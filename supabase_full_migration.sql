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

-- 7. Student Full Names (Last Name + First Name) & Birthdays (v5)
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS last_name TEXT,
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS birth_date DATE;

UPDATE public.students SET last_name = 'Akhmedov',       first_name = 'Oybek',        name = 'Akhmedov Oybek',            birth_date = '2013-08-31' WHERE name IN ('Oybek', 'Akhmedov Oybek');
UPDATE public.students SET last_name = 'Bakhtiyorov',    first_name = 'Yahyo',        name = 'Bakhtiyorov Yahyo',         birth_date = '2014-06-17' WHERE name IN ('Yahyo', 'Bakhtiyorov Yahyo');
UPDATE public.students SET last_name = 'Uzokov',         first_name = 'Saidakbar',    name = 'Uzokov Saidakbar',          birth_date = '2014-06-23' WHERE name IN ('Saidakbar', 'Uzokov Saidakbar');
UPDATE public.students SET last_name = 'Alimjanov',      first_name = 'Zubayr',       name = 'Alimjanov Zubayr',          birth_date = '2013-08-05' WHERE name IN ('Zubayr', 'Alimjanov Zubayr');
UPDATE public.students SET last_name = 'Iskandarov',     first_name = 'Azam',         name = 'Iskandarov Azam',           birth_date = '2013-12-20' WHERE name IN ('Azam', 'Iskandarov Azam');
UPDATE public.students SET last_name = 'Shomansurov',    first_name = 'Javhar',       name = 'Shomansurov Javhar',        birth_date = '2013-05-17' WHERE name IN ('Javhar', 'Shomansurov Javhar');
UPDATE public.students SET last_name = 'Mokhirov',       first_name = 'Ansoriddin',   name = 'Mokhirov Ansoriddin',       birth_date = '2013-08-15' WHERE name IN ('Ansor', 'Ansoriddin', 'Mokhirov Ansoriddin');
UPDATE public.students SET last_name = 'Mukhammedova',   first_name = 'Diyora',       name = 'Mukhammedova Diyora',       birth_date = '2013-11-20' WHERE name IN ('Diyora', 'Mukhammedova Diyora');
UPDATE public.students SET last_name = 'Mert',           first_name = 'Emirhan',      name = 'Mert Emirhan',              birth_date = '2013-12-10' WHERE name IN ('Emirhan', 'Mert Emirhan');
UPDATE public.students SET last_name = 'Zokirov',        first_name = 'Abdulazim',    name = 'Zokirov Abdulazim',         birth_date = '2013-05-25' WHERE name IN ('Abdulazim', 'Zokirov Abdulazim');
UPDATE public.students SET last_name = 'Zokirov',        first_name = 'Abdulmajid',   name = 'Zokirov Abdulmajid',        birth_date = '2013-08-07' WHERE name IN ('Abdulmajid', 'Zokirov Abdulmajid');
UPDATE public.students SET last_name = 'Gayratkhodjaev', first_name = 'Akbarkhuja',   name = 'Gayratkhodjaev Akbarkhuja', birth_date = '2013-11-18' WHERE name IN ('Akbarhoja', 'Akbarkhuja', 'Gayratkhodjaev Akbarkhuja');
UPDATE public.students SET last_name = 'Ismailov',       first_name = 'Jahongir',     name = 'Ismailov Jahongir',         birth_date = '2013-08-05' WHERE name IN ('Jahongir', 'Ismailov Jahongir');
UPDATE public.students SET last_name = 'Ikramov',        first_name = 'Muhammadali',  name = 'Ikramov Muhammadali',       birth_date = '2013-11-28' WHERE name IN ('Muhammadali', 'Ikramov Muhammadali');
UPDATE public.students SET last_name = 'Ravshanbekov',   first_name = 'Abdulqahhor',  name = 'Ravshanbekov Abdulqahhor',  birth_date = '2013-10-01' WHERE name IN ('Abdulqahhor', 'Ravshanbekov Abdulqahhor');
UPDATE public.students SET last_name = 'Parpiboeva',     first_name = 'E''zoza',      name = 'Parpiboeva E''zoza',        birth_date = '2014-04-07' WHERE name IN ('E''zoza', 'Ezoza', 'Parpiboeva E''zoza');
UPDATE public.students SET last_name = 'Khikmatova',     first_name = 'Yasmin',       name = 'Khikmatova Yasmin',         birth_date = '2014-04-07' WHERE name IN ('Yasmin', 'Yasmina', 'Khikmatova Yasmin');
UPDATE public.students SET last_name = 'Tokhirjonova',   first_name = 'Fazliya',      name = 'Tokhirjonova Fazliya',      birth_date = '2013-06-14' WHERE name IN ('Fazliya', 'Tokhirjonova Fazliya');
UPDATE public.students SET last_name = 'Hayat',          first_name = 'Sofiya',       name = 'Hayat Sofiya',              birth_date = '2013-12-31' WHERE name IN ('Sofiya', 'Hayat Sofiya');
UPDATE public.students SET last_name = 'Abdurashidova',  first_name = 'Charos',       name = 'Abdurashidova Charos',      birth_date = '2014-01-30' WHERE name IN ('Charos', 'Abdurashidova Charos');

-- 8. Role Grants & Row Level Security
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
