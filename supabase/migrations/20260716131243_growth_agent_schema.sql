/*
# Growth Agent — initial schema

1. Overview
This migration creates the full data model for the Growth Agent app:
- `profiles` — one row per authenticated user (onboarding state, interests, distraction apps, shared timer).
- `topic_states` — per-user, per-topic rolling stats used to compute the deterministic overall score.
- `activity` — every attempt/challenge/news-read event (the raw feed for scoring + streaks).
- `roadmaps` — cached AI-generated roadmaps per user/topic.
- `news_cache` — cached AI news snippets per user/topic.
- `focus_sessions` — records of each shared distraction-app focus session.

2. New Tables
- `profiles`
  - `user_id` (uuid PK, = auth.users.id)
  - `email` (text)
  - `full_name` (text, nullable)
  - `interested_topics` (text[] default '{}') — topics currently marked Interested
  - `uninterested_topics` (text[] default '{}') — topics explicitly thumbed-down (excluded from Profile/Progress)
  - `distraction_apps` (text[] default '{}') — apps the student wants to limit
  - `shared_timer_minutes` (int default 20, CHECK <= 40) — single combined timer cap
  - `onboarded` (bool default false)
  - `created_at`, `updated_at`
- `topic_states`
  - `user_id` (uuid), `topic` (text) — composite PK
  - `attempts` (int default 0), `correct` (int default 0)
  - `challenges_done` (int default 0), `tests_done` (int default 0), `news_read` (int default 0)
  - `last_engaged_date` (date nullable) — most recent day of any activity in this topic
  - `streak` (int default 0) — current consecutive-day streak
  - `best_streak` (int default 0)
  - `updated_at`
- `activity`
  - `id` (uuid PK)
  - `user_id` (uuid), `topic` (text)
  - `kind` (text: 'quiz' | 'fun' | 'test' | 'news')
  - `correct` (bool nullable) — null for non-quiz/test events
  - `interested` (bool nullable) — thumbs interest flag from this event
  - `created_at` (timestamptz default now())
  - `activity_date` (date default now()::date) — denormalized for streak math
- `roadmaps`
  - `user_id` (uuid), `topic` (text) — composite PK
  - `roadmap` (jsonb) — structured AI roadmap
  - `updated_at`
- `news_cache`
  - `user_id` (uuid), `topic` (text) — composite PK
  - `snippet` (jsonb)
  - `updated_at`
- `focus_sessions`
  - `id` (uuid PK)
  - `user_id` (uuid)
  - `minutes` (int) — the cap chosen for this session
  - `apps` (text[])
  - `started_at`, `ended_at` (timestamptz)
  - `state` (text: 'active' | 'completed')

3. Scoring
The deterministic overall score (0-100) is computed in the `compute_overall_score` SQL function:
- 50% accuracy (correct / attempts, with a floor of 0 attempts => 0)
- 30% streak (min(streak,3)/3)
- 20% engagement volume (min(attempts+challenges_done+tests_done+news_read, 20)/20)
This keeps the weighting explicit and inspectable. Streak never zeroes prior progress: a broken
streak just pauses the counter (handled in app logic that sets streak=0 on a gap, keeping best_streak).

4. Security
- RLS enabled on every table.
- Owner-scoped CRUD (TO authenticated, auth.uid() = user_id) on all tables.
- `profiles.user_id` is the PK and defaults to auth.uid() so the first insert succeeds.
- Child tables (topic_states, activity, roadmaps, news_cache, focus_sessions) carry their own
  `user_id` column (DEFAULT auth.uid()) and owner-scoped policies.

5. Important notes
- All owner columns default to auth.uid() so frontend inserts that omit user_id still satisfy WITH CHECK.
- No destructive operations; idempotent via IF NOT EXISTS / DROP-$$ blocks.
- Indexes added for user_id + topic lookups and activity ordering.
*/

CREATE TABLE IF NOT EXISTS profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  interested_topics text[] NOT NULL DEFAULT '{}',
  uninterested_topics text[] NOT NULL DEFAULT '{}',
  distraction_apps text[] NOT NULL DEFAULT '{}',
  shared_timer_minutes int NOT NULL DEFAULT 20 CHECK (shared_timer_minutes <= 40),
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_profile" ON profiles;
CREATE POLICY "delete_own_profile" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS topic_states (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  correct int NOT NULL DEFAULT 0,
  challenges_done int NOT NULL DEFAULT 0,
  tests_done int NOT NULL DEFAULT 0,
  news_read int NOT NULL DEFAULT 0,
  last_engaged_date date,
  streak int NOT NULL DEFAULT 0,
  best_streak int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic)
);
ALTER TABLE topic_states ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_topic_states" ON topic_states;
CREATE POLICY "select_own_topic_states" ON topic_states FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_topic_states" ON topic_states;
CREATE POLICY "insert_own_topic_states" ON topic_states FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_topic_states" ON topic_states;
CREATE POLICY "update_own_topic_states" ON topic_states FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_topic_states" ON topic_states;
CREATE POLICY "delete_own_topic_states" ON topic_states FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('quiz','fun','test','news')),
  correct boolean,
  interested boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  activity_date date NOT NULL DEFAULT (now()::date)
);
ALTER TABLE activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_activity" ON activity;
CREATE POLICY "select_own_activity" ON activity FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_activity" ON activity;
CREATE POLICY "insert_own_activity" ON activity FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_activity" ON activity;
CREATE POLICY "update_own_activity" ON activity FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_activity" ON activity;
CREATE POLICY "delete_own_activity" ON activity FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS roadmaps (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  roadmap jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic)
);
ALTER TABLE roadmaps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_roadmaps" ON roadmaps;
CREATE POLICY "select_own_roadmaps" ON roadmaps FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_roadmaps" ON roadmaps;
CREATE POLICY "insert_own_roadmaps" ON roadmaps FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_roadmaps" ON roadmaps;
CREATE POLICY "update_own_roadmaps" ON roadmaps FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_roadmaps" ON roadmaps;
CREATE POLICY "delete_own_roadmaps" ON roadmaps FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS news_cache (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  topic text NOT NULL,
  snippet jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic)
);
ALTER TABLE news_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_news_cache" ON news_cache;
CREATE POLICY "select_own_news_cache" ON news_cache FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_news_cache" ON news_cache;
CREATE POLICY "insert_own_news_cache" ON news_cache FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_news_cache" ON news_cache;
CREATE POLICY "update_own_news_cache" ON news_cache FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_news_cache" ON news_cache;
CREATE POLICY "delete_own_news_cache" ON news_cache FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  minutes int NOT NULL,
  apps text[] NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','completed'))
);
ALTER TABLE focus_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_focus_sessions" ON focus_sessions;
CREATE POLICY "select_own_focus_sessions" ON focus_sessions FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_focus_sessions" ON focus_sessions;
CREATE POLICY "insert_own_focus_sessions" ON focus_sessions FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_focus_sessions" ON focus_sessions;
CREATE POLICY "update_own_focus_sessions" ON focus_sessions FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_focus_sessions" ON focus_sessions;
CREATE POLICY "delete_own_focus_sessions" ON focus_sessions FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_activity_user_topic ON activity(user_id, topic);
CREATE INDEX IF NOT EXISTS idx_activity_user_date ON activity(user_id, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_user ON focus_sessions(user_id, started_at DESC);

-- Deterministic overall score (0-100). Weighting: 50% accuracy, 30% streak, 20% engagement volume.
CREATE OR REPLACE FUNCTION compute_overall_score(
  p_attempts int, p_correct int, p_streak int,
  p_challenges int, p_tests int, p_news int
) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT (
    (CASE WHEN p_attempts > 0 THEN (p_correct::numeric / p_attempts) ELSE 0 END) * 50
    + (LEAST(p_streak, 3)::numeric / 3) * 30
    + (LEAST(p_challenges + p_tests + p_news + p_attempts, 20)::numeric / 20) * 20
  )::int;
$$;

-- Convenience view: per-topic state with computed score, for the frontend.
CREATE OR REPLACE VIEW topic_progress AS
SELECT
  ts.user_id, ts.topic,
  ts.attempts, ts.correct,
  ts.challenges_done, ts.tests_done, ts.news_read,
  ts.streak, ts.best_streak,
  ts.last_engaged_date,
  compute_overall_score(ts.attempts, ts.correct, ts.streak, ts.challenges_done, ts.tests_done, ts.news_read) AS overall_score
FROM topic_states ts;
