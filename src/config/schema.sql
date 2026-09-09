-- PostgreSQL schema bootstrap for InsightFlow
-- Run this in Render PostgreSQL before first production release

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  segment TEXT,
  health_score INTEGER,
  active_products JSONB NOT NULL DEFAULT '[]'::jsonb,
  responsible_consultant_id TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analyses (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id),
  consultant_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL,
  raw_transcription TEXT,
  executive_summary TEXT,
  next_best_action TEXT,
  talk_ratio_consultant NUMERIC(5,2),
  talk_ratio_client NUMERIC(5,2),
  processing_started_at TIMESTAMPTZ,
  processing_ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL REFERENCES analyses(id),
  client_id TEXT NOT NULL REFERENCES clients(id),
  type TEXT NOT NULL,
  severity INTEGER NOT NULL,
  excerpt TEXT,
  detail TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN',
  resolved_by TEXT REFERENCES users(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_products (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL REFERENCES analyses(id),
  product_name TEXT NOT NULL,
  mention_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_pain_points (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL REFERENCES analyses(id),
  description TEXT NOT NULL,
  urgency INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sanitization_audit_log (
  id TEXT PRIMARY KEY,
  analysis_id TEXT REFERENCES analyses(id),
  user_id TEXT REFERENCES users(id),
  pre_hash TEXT NOT NULL,
  post_hash TEXT NOT NULL,
  removed_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_created_at ON alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitization_audit_analysis ON sanitization_audit_log(analysis_id);

-- Seed users (password: totvs123)
INSERT INTO users (id, email, name, role, password_hash, active)
VALUES
  ('user-1', 'consultor@totvs.com.br', 'Ricardo Alves', 'consultant', '$2b$10$hCEfrqw3thEKmBf.uHKq0OcJnMFleUB3n1508zwWzbr35GbJ9RjL2', TRUE),
  ('user-2', 'diretor@totvs.com.br', 'Maria Souza', 'director', '$2b$10$hCEfrqw3thEKmBf.uHKq0OcJnMFleUB3n1508zwWzbr35GbJ9RjL2', TRUE),
  ('user-3', 'admin@totvs.com.br', 'Admin TOTVS', 'admin', '$2b$10$hCEfrqw3thEKmBf.uHKq0OcJnMFleUB3n1508zwWzbr35GbJ9RjL2', TRUE)
ON CONFLICT (email) DO NOTHING;
