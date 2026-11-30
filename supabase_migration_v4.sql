-- ============================================================================
-- Non-Destructive Migration v4 for IGS MYP 3 Activity Hub
-- Run this in Supabase SQL Editor to enable permanent storage for:
--   1. MYP 3 Global Class Chat (public.class_chat_messages)
-- ============================================================================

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

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.class_chat_messages TO anon, authenticated;
GRANT ALL PRIVILEGES ON public.class_chat_messages TO service_role;

ALTER TABLE public.class_chat_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'class_chat_messages'
      AND policyname = 'Allow public read access on class_chat_messages'
  ) THEN
    CREATE POLICY "Allow public read access on class_chat_messages"
      ON public.class_chat_messages FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'class_chat_messages'
      AND policyname = 'Allow service_role full access on class_chat_messages'
  ) THEN
    CREATE POLICY "Allow service_role full access on class_chat_messages"
      ON public.class_chat_messages FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;
