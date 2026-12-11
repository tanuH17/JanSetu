-- ====================================================================
-- JanSetu Platform: Comprehensive Upgrades Migration
-- Migration: 20261127000001_platform_upgrades_voting_assignment_polling.sql
-- Features:
-- 1. Support Admin & Department Official Roles & Permissions
-- 2. Interactive Polls: Editable Votes, Upsert, Deadlines, RLS Policies
-- 3. Dynamic Priority Calculation on Community Upvotes
-- 4. Department Official Worker & Manager Assignment Tracking
-- 5. Public / Anon Access for Landing Page Marquee Updates
-- ====================================================================

BEGIN;

-- --------------------------------------------------------------------
-- 1. ROLE EXTENSION: SUPPORT ADMIN ROLE IN PROFILES
-- --------------------------------------------------------------------
DO $$
BEGIN
  -- Drop existing check constraint on profiles.role if it restricts to citizen/rep/dept
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
  END IF;

  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('citizen', 'representative', 'department_official', 'admin'));
END $$;

-- --------------------------------------------------------------------
-- 2. ENHANCE SURVEYS & INTERACTIVE POLLING
-- --------------------------------------------------------------------
ALTER TABLE public.surveys
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hide_results_until_voted BOOLEAN NOT NULL DEFAULT false;

-- Allow Department Officials to create and manage surveys
DROP POLICY IF EXISTS "Representatives can create surveys in their constituency" ON public.surveys;
CREATE POLICY "Authorized creators can create surveys"
  ON public.surveys FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'representative' AND constituency = public.current_user_constituency())
      OR (public.current_user_role() = 'department_official' AND department_id = public.current_user_department_id())
    )
  );

DROP POLICY IF EXISTS "Representatives can update their own surveys" ON public.surveys;
CREATE POLICY "Authorized creators can update own surveys"
  ON public.surveys FOR UPDATE
  TO authenticated
  USING (
    author_id = auth.uid()
    OR public.current_user_role() = 'admin'
  )
  WITH CHECK (
    author_id = auth.uid()
    OR public.current_user_role() = 'admin'
  );

-- Survey votes: Allow citizen to change vote (UPDATE) and withdraw vote (DELETE) while survey is active
DROP POLICY IF EXISTS "Citizens can change own vote in active surveys" ON public.survey_votes;
CREATE POLICY "Citizens can change own vote in active surveys"
  ON public.survey_votes FOR UPDATE
  TO authenticated
  USING (
    citizen_id = auth.uid()
    AND public.current_user_role() = 'citizen'
    AND EXISTS (
      SELECT 1 FROM public.surveys s
      WHERE s.id = survey_id
        AND s.is_active = true
        AND (s.expires_at IS NULL OR s.expires_at > now())
        AND s.closed_at IS NULL
    )
  )
  WITH CHECK (
    citizen_id = auth.uid()
    AND selected_option_index >= 0
    AND EXISTS (
      SELECT 1 FROM public.surveys s
      WHERE s.id = survey_id
        AND s.is_active = true
        AND (s.expires_at IS NULL OR s.expires_at > now())
        AND s.closed_at IS NULL
        AND selected_option_index < jsonb_array_length(s.options)
    )
  );

DROP POLICY IF EXISTS "Citizens can remove own survey vote" ON public.survey_votes;
CREATE POLICY "Citizens can remove own survey vote"
  ON public.survey_votes FOR DELETE
  TO authenticated
  USING (
    citizen_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.surveys s
      WHERE s.id = survey_id
        AND s.is_active = true
        AND (s.expires_at IS NULL OR s.expires_at > now())
        AND s.closed_at IS NULL
    )
  );

-- Secure Atomic Voting RPC (WhatsApp / YouTube Style: Replace previous vote)
CREATE OR REPLACE FUNCTION public.cast_or_change_survey_vote(
  p_survey_id UUID,
  p_option_index INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_survey RECORD;
  v_user_id UUID := auth.uid();
  v_role TEXT := public.current_user_role();
  v_constituency TEXT := public.current_user_constituency();
  v_options_len INT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to vote.';
  END IF;

  IF v_role <> 'citizen' THEN
    RAISE EXCEPTION 'Only verified citizens can cast survey votes.';
  END IF;

  -- Verify survey exists, is active, within jurisdiction, and not expired
  SELECT * INTO v_survey
  FROM public.surveys
  WHERE id = p_survey_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Survey or poll not found.';
  END IF;

  IF NOT v_survey.is_active OR v_survey.closed_at IS NOT NULL THEN
    RAISE EXCEPTION 'This poll has been closed.';
  END IF;

  IF v_survey.expires_at IS NOT NULL AND v_survey.expires_at <= now() THEN
    RAISE EXCEPTION 'This poll has expired.';
  END IF;

  IF v_survey.constituency IS NOT NULL AND v_constituency IS NOT NULL AND v_survey.constituency <> v_constituency THEN
    RAISE EXCEPTION 'You can only vote in polls for your registered constituency.';
  END IF;

  v_options_len := jsonb_array_length(v_survey.options);
  IF p_option_index < 0 OR p_option_index >= v_options_len THEN
    RAISE EXCEPTION 'Invalid option selected.';
  END IF;

  -- Upsert: Insert or replace existing vote
  INSERT INTO public.survey_votes (survey_id, citizen_id, selected_option_index, created_at)
  VALUES (p_survey_id, v_user_id, p_option_index, now())
  ON CONFLICT (survey_id, citizen_id)
  DO UPDATE SET
    selected_option_index = EXCLUDED.selected_option_index,
    created_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'survey_id', p_survey_id,
    'selected_option_index', p_option_index,
    'message', 'Vote recorded successfully'
  );
END;
$$;
REVOKE ALL ON FUNCTION public.cast_or_change_survey_vote(UUID, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cast_or_change_survey_vote(UUID, INT) TO authenticated;

-- Function for creators to close poll manually
CREATE OR REPLACE FUNCTION public.close_survey_poll(p_survey_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_survey RECORD;
  v_user_id UUID := auth.uid();
  v_role TEXT := public.current_user_role();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_survey FROM public.surveys WHERE id = p_survey_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Poll not found.';
  END IF;

  IF v_survey.author_id <> v_user_id AND v_role <> 'admin' THEN
    RAISE EXCEPTION 'Only the poll creator or an administrator can close this poll.';
  END IF;

  UPDATE public.surveys
  SET is_active = false, closed_at = now()
  WHERE id = p_survey_id;

  RETURN jsonb_build_object('success', true, 'survey_id', p_survey_id, 'is_active', false);
END;
$$;
REVOKE ALL ON FUNCTION public.close_survey_poll(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_survey_poll(UUID) TO authenticated;

-- --------------------------------------------------------------------
-- 3. DYNAMIC COMPLAINT PRIORITY CALCULATION VIA COMMUNITY VOTES
-- --------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.recalculate_complaint_priority(p_complaint_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_vote_count BIGINT;
  v_category TEXT;
  v_current_status TEXT;
  v_new_priority TEXT;
BEGIN
  SELECT category, status INTO v_category, v_current_status
  FROM public.complaints
  WHERE id = p_complaint_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Count valid community upvotes
  SELECT count(*) INTO v_vote_count
  FROM public.complaint_upvotes
  WHERE complaint_id = p_complaint_id;

  -- Priority Threshold Rules:
  -- 1. Critical Public Safety / Hazards start as urgent
  IF v_category = 'Disaster & Hazard' THEN
    v_new_priority := 'urgent';
  -- 2. Very high community attention (25+ votes) with severe civic categories
  ELSIF v_vote_count >= 25 AND v_category IN ('Electricity & Street Lighting', 'Water Supply & Drainage', 'Public Health & Hygiene') THEN
    v_new_priority := 'urgent';
  -- 3. High community concern (15+ votes)
  ELSIF v_vote_count >= 15 THEN
    v_new_priority := 'high';
  -- 4. Moderate community concern (5-14 votes)
  ELSIF v_vote_count >= 5 THEN
    v_new_priority := 'medium';
  -- 5. Standard low concern (<5 votes)
  ELSE
    v_new_priority := 'low';
  END IF;

  UPDATE public.complaints
  SET priority = v_new_priority, updated_at = now()
  WHERE id = p_complaint_id AND priority IS DISTINCT FROM v_new_priority;
END;
$$;

-- Trigger to recalculate priority on upvote add or remove
CREATE OR REPLACE FUNCTION public.handle_upvote_priority_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.recalculate_complaint_priority(NEW.complaint_id);
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_complaint_priority(OLD.complaint_id);
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trigger_upvote_priority_change ON public.complaint_upvotes;
CREATE TRIGGER trigger_upvote_priority_change
  AFTER INSERT OR DELETE ON public.complaint_upvotes
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_upvote_priority_change();

-- --------------------------------------------------------------------
-- 4. DEPARTMENT OFFICIAL: WORKER & MANAGER ASSIGNMENT WORKFLOW
-- --------------------------------------------------------------------

-- Table to store detailed assignment history, task execution progress, and activity logs
CREATE TABLE IF NOT EXISTS public.complaint_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assignee_name TEXT NOT NULL,
  assignee_role TEXT NOT NULL DEFAULT 'worker' CHECK (assignee_role IN ('manager', 'supervisor', 'field_engineer', 'worker')),
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'work_completed', 'reassigned', 'verified')),
  progress_percentage INT NOT NULL DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  instructions TEXT,
  work_notes TEXT,
  target_date DATE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_complaint_assignments_complaint ON public.complaint_assignments(complaint_id);
CREATE INDEX IF NOT EXISTS idx_complaint_assignments_assignee ON public.complaint_assignments(assigned_to);
CREATE INDEX IF NOT EXISTS idx_complaint_assignments_dept ON public.complaint_assignments(department_id);

ALTER TABLE public.complaint_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view complaint assignments" ON public.complaint_assignments;
CREATE POLICY "Authenticated users can view complaint assignments"
  ON public.complaint_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
    )
  );

DROP POLICY IF EXISTS "Department officials and admins can assign workers" ON public.complaint_assignments;
CREATE POLICY "Department officials and admins can assign workers"
  ON public.complaint_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('department_official', 'admin', 'representative')
  );

DROP POLICY IF EXISTS "Assigned workers and officials can update assignment progress" ON public.complaint_assignments;
CREATE POLICY "Assigned workers and officials can update assignment progress"
  ON public.complaint_assignments FOR UPDATE
  TO authenticated
  USING (
    assigned_to = auth.uid()
    OR assigned_by = auth.uid()
    OR public.current_user_role() IN ('department_official', 'admin')
  )
  WITH CHECK (
    assigned_to = auth.uid()
    OR assigned_by = auth.uid()
    OR public.current_user_role() IN ('department_official', 'admin')
  );

-- Trigger to notify assigned employee on assignment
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

    INSERT INTO public.notifications (
      user_id,
      title,
      message,
      type,
      link
    )
    VALUES (
      NEW.assigned_to,
      'New Task Assignment: ' || COALESCE(v_complaint.tracking_id, 'JS-TASK'),
      'You have been assigned to work on: "' || SUBSTRING(v_complaint.title FROM 1 FOR 60) || '". Target date: ' || COALESCE(NEW.target_date::text, 'Not specified') || '.',
      'complaint_assignment',
      '#assigned-tasks'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_assignment ON public.complaint_assignments;
CREATE TRIGGER trigger_notify_assignment
  AFTER INSERT ON public.complaint_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_assignment_notification();

-- Relax protect_complaint_report_fields to allow department officials to update assigned_official_id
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

-- Allow flexible department official transitions including assigning tasks
CREATE OR REPLACE FUNCTION public.enforce_complaint_status_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.current_user_role();
  v_allowed BOOLEAN := false;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL OR auth.role() = 'service_role' OR v_role = 'admin' THEN
    RETURN NEW;
  END IF;

  IF v_role = 'representative' THEN
    v_allowed := (OLD.status = 'submitted' AND NEW.status IN ('under_review', 'assigned', 'rejected'))
      OR (OLD.status = 'under_review' AND NEW.status IN ('assigned', 'rejected'))
      OR (OLD.status = 'assigned' AND NEW.status IN ('under_review', 'rejected'));
  ELSIF v_role = 'department_official' THEN
    v_allowed := (OLD.status IN ('assigned', 'submitted', 'under_review') AND NEW.status IN ('assigned', 'in_progress', 'rejected'))
      OR (OLD.status = 'in_progress' AND NEW.status IN ('in_progress', 'resolved', 'rejected', 'assigned'));
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'This role cannot make the requested complaint status transition from % to %.', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$;

-- --------------------------------------------------------------------
-- 5. PUBLIC ACCESS POLICIES FOR LANDING PAGE MARQUEE & FEEDS
-- --------------------------------------------------------------------

-- Allow anonymous visitors to read public announcements
DROP POLICY IF EXISTS "Public can view announcements" ON public.announcements;
CREATE POLICY "Public can view announcements"
  ON public.announcements FOR SELECT
  TO anon
  USING (true);

-- Allow anonymous visitors to read public sanctioned projects
DROP POLICY IF EXISTS "Public can view public projects" ON public.public_projects;
CREATE POLICY "Public can view public projects"
  ON public.public_projects FOR SELECT
  TO anon
  USING (true);

-- Allow anonymous visitors to read active surveys
DROP POLICY IF EXISTS "Public can view active surveys" ON public.surveys;
CREATE POLICY "Public can view active surveys"
  ON public.surveys FOR SELECT
  TO anon
  USING (is_active = true);

-- Grant anon access to public complaint feed
GRANT SELECT ON public.public_complaint_feed TO anon;

COMMIT;
