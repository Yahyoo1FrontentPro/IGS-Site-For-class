-- ============================================================================
-- Complete Non-Destructive Supabase Migration (v2 + v3 + v4)
-- Safe to run multiple times on live project kplkapmfvrocwejhmfap.
-- Preserves all existing students, points, schedules, elections, and accounts!
-- ============================================================================

-- 1. Custom Role Titles on app_users
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS role_title TEXT;

UPDATE public.app_users
  SET role_title = 'Class Leader'
  WHERE username_lower = 'yahyoo_erikovich' AND role_title IS NULL;

-- 2. Student Absence Reports
CREATE TABLE IF NOT EXISTS public.absence_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  absence_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'acknowledged')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_absence_reports_date
  ON public.absence_reports(absence_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_absence_reports_user_id
  ON public.absence_reports(user_id);

-- 3. Daily Roll-Call Attendance
CREATE TABLE IF NOT EXISTS public.roll_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roll_date DATE NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'excused')),
  note TEXT,
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT roll_calls_unique_date_student UNIQUE (roll_date, student_id)
);

CREATE INDEX IF NOT EXISTS idx_roll_calls_date
  ON public.roll_calls(roll_date DESC, student_name ASC);

-- 4. Teacher No-Show & Cancelled Classes Log
CREATE TABLE IF NOT EXISTS public.lesson_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_date DATE NOT NULL,
  incident_type TEXT NOT NULL CHECK (incident_type IN ('teacher_noshow', 'class_cancelled')),
  subject_name TEXT NOT NULL,
  teacher_name TEXT,
  period_label TEXT,
  notes TEXT,
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_incidents_date
  ON public.lesson_incidents(incident_date DESC, created_at DESC);

-- 5. Homework Assignments per Subject
CREATE TABLE IF NOT EXISTS public.homework_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  due_date DATE NOT NULL,
  link_url TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_homework_due_date
  ON public.homework_assignments(due_date ASC, created_at DESC);

-- 6. MYP 3 Global Class Chat
CREATE TABLE IF NOT EXISTS public.class_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  user_role TEXT NOT NULL DEFAULT 'student' CHECK (user_role IN ('admin', 'student', 'ai')),
  role_title TEXT,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_class_chat_created_at
  ON public.class_chat_messages(created_at DESC);

-- 7. Role Grants & Row Level Security
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.homework_assignments, public.class_chat_messages TO anon, authenticated;
REVOKE ALL ON public.absence_reports, public.roll_calls, public.lesson_incidents FROM anon, authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

ALTER TABLE public.absence_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roll_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_chat_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'absence_reports'
      AND policyname = 'Allow service_role full access on absence_reports'
  ) THEN
    CREATE POLICY "Allow service_role full access on absence_reports"
      ON public.absence_reports FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'roll_calls'
      AND policyname = 'Allow service_role full access on roll_calls'
  ) THEN
    CREATE POLICY "Allow service_role full access on roll_calls"
      ON public.roll_calls FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'lesson_incidents'
      AND policyname = 'Allow service_role full access on lesson_incidents'
  ) THEN
    CREATE POLICY "Allow service_role full access on lesson_incidents"
      ON public.lesson_incidents FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'homework_assignments'
      AND policyname = 'Allow public read access on homework_assignments'
  ) THEN
    CREATE POLICY "Allow public read access on homework_assignments"
      ON public.homework_assignments FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'homework_assignments'
      AND policyname = 'Allow service_role full access on homework_assignments'
  ) THEN
    CREATE POLICY "Allow service_role full access on homework_assignments"
      ON public.homework_assignments FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'class_chat_messages'
      AND policyname = 'Allow public read access on class_chat_messages'
  ) THEN
    CREATE POLICY "Allow public read access on class_chat_messages"
      ON public.class_chat_messages FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'class_chat_messages'
      AND policyname = 'Allow service_role full access on class_chat_messages'
  ) THEN
    CREATE POLICY "Allow service_role full access on class_chat_messages"
      ON public.class_chat_messages FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
