-- Visual Query Builder: saved query definitions (structured JSON, never raw SQL).
-- The server also runs this idempotently on first use.
CREATE SCHEMA IF NOT EXISTS schemapilot;
CREATE TABLE IF NOT EXISTS schemapilot.saved_queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '',
  connection_key text NOT NULL DEFAULT '',
  definition jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS saved_queries_user_name_uq ON schemapilot.saved_queries (user_id, lower(name));
CREATE INDEX IF NOT EXISTS saved_queries_user_idx ON schemapilot.saved_queries (user_id, updated_at DESC);
