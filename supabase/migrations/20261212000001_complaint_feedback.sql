-- Citizen Feedback & Rating System for Resolved Complaints
-- Adds public.complaint_feedback with strict database constraints and RLS policies.

CREATE TABLE IF NOT EXISTS public.complaint_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  feedback_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT complaint_feedback_unique_complaint UNIQUE (complaint_id)
);

CREATE INDEX IF NOT EXISTS idx_complaint_feedback_citizen_id
  ON public.complaint_feedback(citizen_id);

CREATE INDEX IF NOT EXISTS idx_complaint_feedback_created_at
  ON public.complaint_feedback(created_at DESC);

ALTER TABLE public.complaint_feedback ENABLE ROW LEVEL SECURITY;

-- 1. Citizens can insert feedback only for their own resolved complaints
CREATE POLICY "Citizens can insert feedback for own resolved complaints"
  ON public.complaint_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (
    citizen_id = auth.uid()
    AND public.current_user_role() = 'citizen'
    AND EXISTS (
      SELECT 1
      FROM public.complaints c
      WHERE c.id = complaint_feedback.complaint_id
        AND c.citizen_id = auth.uid()
        AND c.status = 'resolved'
    )
  );

-- 2. Citizens can view their own feedback
CREATE POLICY "Citizens can view own feedback"
  ON public.complaint_feedback
  FOR SELECT
  TO authenticated
  USING (
    citizen_id = auth.uid()
    AND public.current_user_role() = 'citizen'
  );

-- 3. Representatives can view feedback only for complaints in their assigned constituency
CREATE POLICY "Representatives can view constituency feedback"
  ON public.complaint_feedback
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() = 'representative'
    AND EXISTS (
      SELECT 1
      FROM public.complaints c
      WHERE c.id = complaint_feedback.complaint_id
        AND c.constituency = public.current_user_constituency()
    )
  );
