-- ====================================================================
-- JanSetu Platform: Map, Location, Media & Support-Based Priority Upgrade
-- Migration: 20261211000001_map_location_media_and_support_priority.sql
-- ====================================================================

BEGIN;

-- --------------------------------------------------------------------
-- 1. COMPLAINTS: FORMATTED ADDRESS, MULTI-MEDIA & SUPPORT COUNT
-- --------------------------------------------------------------------
ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS formatted_address TEXT,
  ADD COLUMN IF NOT EXISTS media_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS support_count INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_complaints_support_count
  ON public.complaints(support_count DESC, created_at DESC);

-- --------------------------------------------------------------------
-- 2. PUBLIC PROJECTS: SANCTION STATUS & MULTIPLE PUBLIC PHOTOS
-- --------------------------------------------------------------------
ALTER TABLE public.public_projects
  ADD COLUMN IF NOT EXISTS sanction_status TEXT NOT NULL DEFAULT 'sanctioned'
    CHECK (sanction_status IN ('proposed', 'sanctioned', 'in_progress', 'completed')),
  ADD COLUMN IF NOT EXISTS media_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS sanctioned_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_public_projects_sanction_status
  ON public.public_projects(sanction_status, created_at DESC);

-- Restrict anonymous project visibility to sanctioned/approved projects only
DROP POLICY IF EXISTS "Public can view public projects" ON public.public_projects;
CREATE POLICY "Public can view sanctioned public projects"
  ON public.public_projects FOR SELECT
  TO anon
  USING (sanction_status IN ('sanctioned', 'in_progress', 'completed'));

DROP POLICY IF EXISTS "Authenticated users can view public projects" ON public.public_projects;
CREATE POLICY "Authenticated users can view public projects"
  ON public.public_projects FOR SELECT
  TO authenticated
  USING (
    sanction_status IN ('sanctioned', 'in_progress', 'completed')
    OR public.current_user_role() IN ('representative', 'department_official', 'admin')
  );

-- --------------------------------------------------------------------
-- 3. CONFIGURABLE PRIORITY THRESHOLDS TABLE
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.priority_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  low_min INT NOT NULL DEFAULT 0,
  medium_min INT NOT NULL DEFAULT 3,
  high_min INT NOT NULL DEFAULT 10,
  urgent_min INT NOT NULL DEFAULT 25,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_priority_thresholds CHECK (
    low_min >= 0
    AND medium_min > low_min
    AND high_min > medium_min
    AND urgent_min > high_min
  )
);

INSERT INTO public.priority_config (id, low_min, medium_min, high_min, urgent_min)
VALUES ('default', 0, 3, 10, 25)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.priority_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read priority config" ON public.priority_config;
CREATE POLICY "Anyone can read priority config"
  ON public.priority_config FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can update priority config" ON public.priority_config;
CREATE POLICY "Admins can update priority config"
  ON public.priority_config FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- --------------------------------------------------------------------
-- 4. SUPPORT-BASED PRIORITY CALCULATION & TRIGGER PROTECTION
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
      IF (to_jsonb(NEW) - ARRAY['status', 'resolution_notes', 'department_id', 'assigned_official_id', 'resolved_at', 'updated_at'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['status', 'resolution_notes', 'department_id', 'assigned_official_id', 'resolved_at', 'updated_at']) THEN
        RAISE EXCEPTION 'Access Denied: Representatives may only update complaint status, department assignment, and resolution notes.';
      END IF;

      IF OLD.resolved_at IS DISTINCT FROM NEW.resolved_at AND OLD.status = NEW.status THEN
        RAISE EXCEPTION 'Access Denied: resolved_at cannot be directly updated.';
      END IF;

    ELSIF v_role = 'department_official' OR v_role = 'admin' THEN
      IF (to_jsonb(NEW) - ARRAY['status', 'resolution_notes', 'resolution_attachment_url', 'assigned_official_id', 'resolved_at', 'updated_at'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['status', 'resolution_notes', 'resolution_attachment_url', 'assigned_official_id', 'resolved_at', 'updated_at']) THEN
        RAISE EXCEPTION 'Department officials may only update complaint workflow fields, employee assignment, and resolution evidence.';
      END IF;

      IF OLD.resolved_at IS DISTINCT FROM NEW.resolved_at AND OLD.status = NEW.status THEN
        RAISE EXCEPTION 'Access Denied: resolved_at cannot be directly updated.';
      END IF;

    ELSE
      RAISE EXCEPTION 'Access Denied: Unauthorized role for complaint updates.';
    END IF;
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

CREATE OR REPLACE FUNCTION public.recalculate_complaint_priority(p_complaint_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_vote_count INT;
  v_medium_min INT := 3;
  v_high_min INT := 10;
  v_urgent_min INT := 25;
  v_new_priority TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.complaints WHERE id = p_complaint_id) THEN
    RETURN;
  END IF;

  SELECT medium_min, high_min, urgent_min
  INTO v_medium_min, v_high_min, v_urgent_min
  FROM public.priority_config
  WHERE id = 'default';

  -- Count unique citizens supporting this complaint
  SELECT COUNT(DISTINCT citizen_id)::INT INTO v_vote_count
  FROM public.complaint_upvotes
  WHERE complaint_id = p_complaint_id;

  IF v_vote_count >= COALESCE(v_urgent_min, 25) THEN
    v_new_priority := 'urgent';
  ELSIF v_vote_count >= COALESCE(v_high_min, 10) THEN
    v_new_priority := 'high';
  ELSIF v_vote_count >= COALESCE(v_medium_min, 3) THEN
    v_new_priority := 'medium';
  ELSE
    v_new_priority := 'low';
  END IF;

  PERFORM set_config('jansetu.internal_priority_update', 'true', true);

  UPDATE public.complaints
  SET
    support_count = v_vote_count,
    priority = v_new_priority,
    updated_at = now()
  WHERE id = p_complaint_id
    AND (support_count IS DISTINCT FROM v_vote_count OR priority IS DISTINCT FROM v_new_priority);

  PERFORM set_config('jansetu.internal_priority_update', 'false', true);
END;
$$;

-- Backfill support_count and priority for existing complaints safely
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM public.complaints LOOP
    PERFORM public.recalculate_complaint_priority(r.id);
  END LOOP;
END $$;

-- --------------------------------------------------------------------
-- 5. UPDATE PUBLIC COMPLAINT FEED VIEW WITH SUPPORT & MEDIA FIELDS
-- --------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_complaint_feed
WITH (security_barrier = true)
AS
SELECT
  c.id, c.tracking_id, c.title, c.category, c.priority, c.status,
  c.district, c.constituency, c.latitude, c.longitude,
  c.department_id, d.name AS department_name, d.code AS department_code,
  c.created_at, c.updated_at, c.resolved_at,
  c.support_count, c.formatted_address, c.landmark, c.media_paths, c.attachment_url, c.resolution_notes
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

-- --------------------------------------------------------------------
-- 6. STORAGE BUCKETS & POLICIES FOR MULTI-PHOTO COMPLAINTS & PUBLIC PROJECTS
-- --------------------------------------------------------------------
-- Allow multiple complaint attachments to be read by authorized viewers
DROP POLICY IF EXISTS "Users can read complaint attachments they can access" ON storage.objects;
CREATE POLICY "Users can read complaint attachments they can access"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'complaint-attachments'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id::text = (storage.foldername(name))[2]
          AND (
            c.attachment_url = name
            OR c.resolution_attachment_url = name
            OR c.media_paths @> to_jsonb(ARRAY[name])
          )
      )
    )
  );

-- Make project-media public for approved/sanctioned project photos while restricting writes to officials
UPDATE storage.buckets
SET public = true
WHERE id = 'project-media';

DROP POLICY IF EXISTS "Users can read project media" ON storage.objects;
DROP POLICY IF EXISTS "Public can read sanctioned project media" ON storage.objects;
CREATE POLICY "Public can read sanctioned project media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'project-media'
    AND (
      (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
      OR EXISTS (
        SELECT 1 FROM public.public_projects p
        WHERE p.id::text = (storage.foldername(name))[2]
          AND (
            p.sanction_status IN ('sanctioned', 'in_progress', 'completed')
            OR public.current_user_role() IN ('representative', 'department_official', 'admin')
          )
          AND (
            p.project_image_url = name
            OR p.video_url = name
            OR p.media_paths @> to_jsonb(ARRAY[name])
          )
      )
    )
  );

DROP POLICY IF EXISTS "Users can upload own project media" ON storage.objects;
CREATE POLICY "Authorized officials can upload project media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'project-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.current_user_role() IN ('representative', 'department_official', 'admin')
  );

DROP POLICY IF EXISTS "Users can update own project media" ON storage.objects;
CREATE POLICY "Authorized officials can update project media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'project-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.current_user_role() IN ('representative', 'department_official', 'admin')
  )
  WITH CHECK (
    bucket_id = 'project-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.current_user_role() IN ('representative', 'department_official', 'admin')
  );

DROP POLICY IF EXISTS "Users can delete own project media" ON storage.objects;
CREATE POLICY "Authorized officials can delete project media"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'project-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.current_user_role() IN ('representative', 'department_official', 'admin')
  );

COMMIT;
