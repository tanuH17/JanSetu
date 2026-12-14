-- ====================================================================
-- JanSetu Platform: Hubli-Dharwad, Rejection Reasons, Deep-Link Notifications & Resolution Time Tracking
-- Migration: 20261214000001_hubli_dharwad_rejection_notifications_resolution.sql
-- ====================================================================

BEGIN;

-- --------------------------------------------------------------------
-- 1. PROFILES: FIRST NAME, LAST NAME, WARD & LOCALITY
-- --------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT,
  ADD COLUMN IF NOT EXISTS ward TEXT,
  ADD COLUMN IF NOT EXISTS locality TEXT;

-- Backfill first_name / last_name safely for existing profiles
UPDATE public.profiles
SET
  first_name = COALESCE(NULLIF(first_name, ''), split_part(trim(full_name), ' ', 1)),
  last_name = COALESCE(
    NULLIF(last_name, ''),
    NULLIF(trim(substring(trim(full_name) FROM length(split_part(trim(full_name), ' ', 1)) + 1)), '')
  )
WHERE full_name IS NOT NULL AND (first_name IS NULL OR last_name IS NULL);

-- Update handle_new_user() to persist first_name, last_name, ward, locality
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_first_name TEXT;
  v_last_name TEXT;
  v_full_name TEXT;
  v_phone TEXT;
  v_state TEXT;
  v_district TEXT;
  v_constituency TEXT;
  v_ward TEXT;
  v_locality TEXT;
BEGIN
  v_first_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'first_name', '')), '');
  v_last_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'last_name', '')), '');
  v_full_name := COALESCE(
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(trim(CONCAT_WS(' ', v_first_name, v_last_name)), ''),
    'Citizen User'
  );
  v_phone := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'phone_number', '')), '');
  v_state := COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'state', '')), ''), 'Uttar Pradesh');
  v_district := COALESCE(NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'district', '')), ''), 'Lucknow');
  v_constituency := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'constituency', '')), '');
  v_ward := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'ward', '')), '');
  v_locality := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'locality', '')), '');

  INSERT INTO public.profiles (
    id,
    full_name,
    first_name,
    last_name,
    phone_number,
    role,
    state,
    district,
    constituency,
    ward,
    locality,
    is_verified
  )
  VALUES (
    NEW.id,
    v_full_name,
    COALESCE(v_first_name, split_part(v_full_name, ' ', 1)),
    v_last_name,
    v_phone,
    'citizen',
    v_state,
    v_district,
    v_constituency,
    v_ward,
    v_locality,
    COALESCE(NEW.email_confirmed_at IS NOT NULL, false)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- --------------------------------------------------------------------
-- 2. COMPLAINTS: WARD, LOCALITY, REJECTION REASON & WORKFLOW TIMESTAMPS
-- --------------------------------------------------------------------
ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS ward TEXT,
  ADD COLUMN IF NOT EXISTS locality TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS work_started_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_complaints_ward ON public.complaints(ward) WHERE ward IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_complaints_resolved_at ON public.complaints(resolved_at DESC) WHERE resolved_at IS NOT NULL;

-- Backfill assigned_at and work_started_at from complaint_status_history if available
UPDATE public.complaints c
SET assigned_at = sub.first_assigned
FROM (
  SELECT complaint_id, MIN(created_at) AS first_assigned
  FROM public.complaint_status_history
  WHERE new_status = 'assigned' OR event_type = 'assignment'
  GROUP BY complaint_id
) sub
WHERE c.id = sub.complaint_id AND c.assigned_at IS NULL;

UPDATE public.complaints c
SET work_started_at = sub.first_started
FROM (
  SELECT complaint_id, MIN(created_at) AS first_started
  FROM public.complaint_status_history
  WHERE new_status = 'in_progress'
  GROUP BY complaint_id
) sub
WHERE c.id = sub.complaint_id AND c.work_started_at IS NULL;

-- --------------------------------------------------------------------
-- 3. PROTECT COMPLAINT FIELDS & AUTO-MAINTAIN LIFECYCLE TIMESTAMPS
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_complaint_report_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_is_maintenance BOOLEAN := false;
BEGIN
  IF (session_user IN ('postgres', 'supabase_admin') AND (auth.role() IS NULL OR auth.role() = ''))
     OR (auth.role() = 'service_role' OR COALESCE(auth.jwt()->>'role', '') = 'service_role') THEN
    v_is_maintenance := true;
  END IF;

  -- Allow internal trigger updates for support_count and priority recalculation
  IF current_setting('jansetu.internal_priority_update', true) = 'true' THEN
    IF (to_jsonb(NEW) - ARRAY['priority', 'support_count', 'updated_at'])
       IS NOT DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['priority', 'support_count', 'updated_at']) THEN
      RETURN NEW;
    END IF;
  END IF;

  IF NOT v_is_maintenance THEN
    IF auth.uid() IS NULL OR auth.role() IS DISTINCT FROM 'authenticated' THEN
      RAISE EXCEPTION 'Access Denied: Caller identity cannot be verified for complaint updates.';
    END IF;

    v_role := public.current_user_role();

    IF v_role = 'citizen' THEN
      RAISE EXCEPTION 'Access Denied: Citizens are not permitted to update complaints.';
    END IF;

    IF v_role = 'representative' THEN
      IF (to_jsonb(NEW) - ARRAY['status', 'resolution_notes', 'rejection_reason', 'department_id', 'assigned_official_id', 'assigned_at', 'work_started_at', 'resolved_at', 'updated_at'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['status', 'resolution_notes', 'rejection_reason', 'department_id', 'assigned_official_id', 'assigned_at', 'work_started_at', 'resolved_at', 'updated_at']) THEN
        RAISE EXCEPTION 'Access Denied: Representatives may only update complaint status, department assignment, rejection reason, and resolution notes.';
      END IF;

      IF OLD.resolved_at IS DISTINCT FROM NEW.resolved_at AND OLD.status = NEW.status THEN
        RAISE EXCEPTION 'Access Denied: resolved_at cannot be directly updated.';
      END IF;

    ELSIF v_role = 'department_official' OR v_role = 'admin' THEN
      IF (to_jsonb(NEW) - ARRAY['status', 'resolution_notes', 'rejection_reason', 'resolution_attachment_url', 'assigned_official_id', 'assigned_at', 'work_started_at', 'resolved_at', 'updated_at'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['status', 'resolution_notes', 'rejection_reason', 'resolution_attachment_url', 'assigned_official_id', 'assigned_at', 'work_started_at', 'resolved_at', 'updated_at']) THEN
        RAISE EXCEPTION 'Department officials may only update complaint workflow fields, employee assignment, and resolution evidence.';
      END IF;

      IF OLD.resolved_at IS DISTINCT FROM NEW.resolved_at AND OLD.status = NEW.status THEN
        RAISE EXCEPTION 'Access Denied: resolved_at cannot be directly updated.';
      END IF;

    ELSE
      RAISE EXCEPTION 'Access Denied: Unauthorized role for complaint updates.';
    END IF;
  END IF;

  -- Maintain lifecycle timestamps automatically
  IF (NEW.status = 'assigned' AND OLD.status IS DISTINCT FROM 'assigned')
     OR (NEW.department_id IS DISTINCT FROM OLD.department_id AND NEW.department_id IS NOT NULL)
     OR (NEW.assigned_official_id IS DISTINCT FROM OLD.assigned_official_id AND NEW.assigned_official_id IS NOT NULL) THEN
    NEW.assigned_at := COALESCE(OLD.assigned_at, now());
  ELSE
    NEW.assigned_at := OLD.assigned_at;
  END IF;

  IF NEW.status = 'in_progress' AND OLD.status IS DISTINCT FROM 'in_progress' THEN
    NEW.work_started_at := COALESCE(OLD.work_started_at, now());
  ELSE
    NEW.work_started_at := OLD.work_started_at;
  END IF;

  IF NEW.status = 'resolved' AND OLD.status IS DISTINCT FROM 'resolved' THEN
    NEW.resolved_at := now();
  ELSIF NEW.status IS DISTINCT FROM 'resolved' AND OLD.status = 'resolved' THEN
    NEW.resolved_at := NULL;
  ELSE
    NEW.resolved_at := OLD.resolved_at;
  END IF;

  RETURN NEW;
END;
$$;

-- Update complaint history trigger to log rejection_reason clearly
CREATE OR REPLACE FUNCTION public.record_complaint_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_note TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.complaint_status_history
      (complaint_id, actor_id, event_type, new_status, new_department_id, note)
    VALUES
      (NEW.id, auth.uid(), 'submitted', NEW.status, NEW.department_id, 'Complaint submitted');
    RETURN NEW;
  END IF;

  v_note := NULLIF(NEW.resolution_notes, '');
  IF NEW.status = 'rejected' AND NULLIF(NEW.rejection_reason, '') IS NOT NULL THEN
    v_note := 'Reason: ' || NEW.rejection_reason || CASE WHEN v_note IS NOT NULL THEN ' — ' || v_note ELSE '' END;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.complaint_status_history
      (complaint_id, actor_id, event_type, old_status, new_status, old_department_id, new_department_id, note)
    VALUES
      (NEW.id, auth.uid(), 'status_change', OLD.status, NEW.status, OLD.department_id, NEW.department_id, v_note);
  ELSIF OLD.department_id IS DISTINCT FROM NEW.department_id THEN
    INSERT INTO public.complaint_status_history
      (complaint_id, actor_id, event_type, old_status, new_status, old_department_id, new_department_id, note)
    VALUES
      (NEW.id, auth.uid(), 'assignment', OLD.status, NEW.status, OLD.department_id, NEW.department_id, v_note);
  ELSIF OLD.priority IS DISTINCT FROM NEW.priority THEN
    INSERT INTO public.complaint_status_history
      (complaint_id, actor_id, event_type, old_status, new_status, old_department_id, new_department_id, note)
    VALUES
      (NEW.id, auth.uid(), 'priority_change', OLD.status, NEW.status, OLD.department_id, NEW.department_id,
       'Priority changed from ' || OLD.priority || ' to ' || NEW.priority);
  ELSIF OLD.resolution_notes IS DISTINCT FROM NEW.resolution_notes OR OLD.rejection_reason IS DISTINCT FROM NEW.rejection_reason THEN
    INSERT INTO public.complaint_status_history
      (complaint_id, actor_id, event_type, old_status, new_status, old_department_id, new_department_id, note)
    VALUES
      (NEW.id, auth.uid(), 'resolution_note', OLD.status, NEW.status, OLD.department_id, NEW.department_id, v_note);
  END IF;
  RETURN NEW;
END;
$$;

-- --------------------------------------------------------------------
-- 4. DIRECT COMPLAINT DEEP-LINK NOTIFICATIONS & DELIVERY AUDIT TABLE
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_complaint_submission_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, link)
  VALUES (
    NEW.citizen_id,
    'Grievance Registered: ' || COALESCE(NEW.tracking_id, 'JS-PENDING'),
    'Your complaint "' || SUBSTRING(NEW.title FROM 1 FOR 60) || '" (' || COALESCE(NEW.tracking_id, 'JS-PENDING') || ') has been submitted and is awaiting verification.',
    'complaint_status',
    '/citizen/dashboard?complaintId=' || NEW.id::text
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_complaint_status_update_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status_label TEXT;
  v_reason TEXT;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
     OR OLD.resolution_notes IS DISTINCT FROM NEW.resolution_notes
     OR OLD.rejection_reason IS DISTINCT FROM NEW.rejection_reason THEN

    v_status_label := INITCAP(REPLACE(NEW.status, '_', ' '));
    v_reason := CASE
      WHEN NEW.status = 'rejected' AND NULLIF(NEW.rejection_reason, '') IS NOT NULL
        THEN ' Reason: ' || NEW.rejection_reason || '.'
      ELSE ''
    END;

    INSERT INTO public.notifications (user_id, title, message, type, link)
    VALUES (
      NEW.citizen_id,
      'Complaint ' || COALESCE(NEW.tracking_id, 'Update') || ': ' || v_status_label,
      'Your complaint "' || SUBSTRING(NEW.title FROM 1 FOR 50) || '" (' || COALESCE(NEW.tracking_id, 'JS-COMPLAINT') || ') is now ' || v_status_label || '.' ||
      v_reason ||
      CASE WHEN NULLIF(NEW.resolution_notes, '') IS NOT NULL THEN ' Remarks: ' || SUBSTRING(NEW.resolution_notes FROM 1 FOR 120) ELSE '' END,
      'complaint_status',
      '/citizen/dashboard?complaintId=' || NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_complaint_assignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.department_id IS DISTINCT FROM OLD.department_id AND NEW.department_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, link)
    SELECT p.id, 'Complaint assigned to your department',
           'Complaint ' || COALESCE(NEW.tracking_id, NEW.id::text) || ' ("' || SUBSTRING(NEW.title FROM 1 FOR 50) || '") has been routed to your department.',
           'complaint_assignment', '/department/dashboard?complaintId=' || NEW.id::text
    FROM public.profiles p
    WHERE p.role = 'department_official' AND p.department_id = NEW.department_id;

    INSERT INTO public.notifications (user_id, title, message, type, link)
    SELECT p.id, 'Complaint routed to department',
           'Complaint ' || COALESCE(NEW.tracking_id, NEW.id::text) || ' was assigned to a department.',
           'complaint_assignment', '/representative/dashboard?complaintId=' || NEW.id::text
    FROM public.profiles p
    WHERE p.role = 'representative' AND p.constituency = NEW.constituency;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_assignment_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_complaint RECORD;
BEGIN
  IF NEW.assigned_to IS NOT NULL THEN
    SELECT title, tracking_id INTO v_complaint
    FROM public.complaints WHERE id = NEW.complaint_id;

    INSERT INTO public.notifications (user_id, title, message, type, link)
    VALUES (
      NEW.assigned_to,
      'New Task Assignment: ' || COALESCE(v_complaint.tracking_id, 'JS-TASK'),
      'You have been assigned to work on: "' || SUBSTRING(v_complaint.title FROM 1 FOR 60) || '". Target date: ' || COALESCE(NEW.target_date::text, 'Not specified') || '.',
      'complaint_assignment',
      '/department/dashboard?complaintId=' || NEW.complaint_id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Notification Delivery Audit Log (Email & SMS)
CREATE TABLE IF NOT EXISTS public.notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID REFERENCES public.notifications(id) ON DELETE CASCADE,
  complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
  recipient TEXT,
  provider TEXT,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'failed', 'skipped_unconfigured')),
  provider_message_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT uq_notification_delivery_channel UNIQUE (notification_id, channel)
);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_user ON public.notification_deliveries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_deliveries_complaint ON public.notification_deliveries(complaint_id, created_at DESC);

ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own notification deliveries" ON public.notification_deliveries;
CREATE POLICY "Users can view own notification deliveries"
  ON public.notification_deliveries FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.current_user_role() = 'admin'
  );

-- --------------------------------------------------------------------
-- 5. UPDATE PUBLIC COMPLAINT FEED VIEW
-- --------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_complaint_feed
WITH (security_barrier = true)
AS
SELECT
  c.id, c.tracking_id, c.title, c.category, c.priority, c.status,
  c.district, c.constituency, c.latitude, c.longitude,
  c.department_id, d.name AS department_name, d.code AS department_code,
  c.created_at, c.updated_at, c.resolved_at,
  c.support_count, c.formatted_address, c.landmark, c.media_paths, c.attachment_url, c.resolution_notes,
  c.ward, c.locality, c.rejection_reason, c.assigned_at, c.work_started_at
FROM public.complaints c
LEFT JOIN public.departments d ON d.id = c.department_id
WHERE
  (public.current_user_role() = 'citizen' AND (
    c.citizen_id = auth.uid()
    OR c.constituency = public.current_user_constituency()
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.district = c.district)
  ))
  OR (public.current_user_role() = 'representative' AND c.constituency = public.current_user_constituency())
  OR (public.current_user_role() = 'department_official' AND c.department_id = public.current_user_department_id())
  OR (public.current_user_role() = 'admin')
  OR (auth.uid() IS NULL);

REVOKE ALL ON public.public_complaint_feed FROM PUBLIC;
GRANT SELECT ON public.public_complaint_feed TO authenticated, anon;

COMMIT;
