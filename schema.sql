-- =============================================================
-- Next Chapter (nextchaptercv.com) — Database Schema
-- Run this ONCE in your Neon / Supabase / Railway SQL editor.
-- Safe to re-run (uses IF NOT EXISTS).
-- =============================================================

CREATE TABLE IF NOT EXISTS documents (
  id SERIAL PRIMARY KEY,
  document_type TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  target_role TEXT NOT NULL,
  target_company TEXT,
  experience_level TEXT DEFAULT 'entry',
  content TEXT NOT NULL,
  ats_score INTEGER DEFAULT 92,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id SERIAL PRIMARY KEY,
  plan TEXT NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT DEFAULT 'NGN' NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  payment_method TEXT DEFAULT 'paystack' NOT NULL,
  status TEXT DEFAULT 'active' NOT NULL,
  paystack_reference TEXT,
  paid_at TIMESTAMP,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS paystack_reference TEXT;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  phone TEXT,
  career_interest TEXT,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS pending_exports (
  id SERIAL PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  file_data TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  expires_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS pending_checkouts (
  id SERIAL PRIMARY KEY,
  reference TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  plan TEXT NOT NULL,
  format TEXT,
  document_type TEXT,
  payload TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  expires_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

ALTER TABLE accounts ALTER COLUMN password_hash DROP NOT NULL;

CREATE TABLE IF NOT EXISTS login_codes (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  consumed_at TIMESTAMP,
  verify_attempts INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS login_codes_email_created_idx ON login_codes (email, created_at DESC);

CREATE TABLE IF NOT EXISTS saved_drafts (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  document_type TEXT NOT NULL,
  title TEXT NOT NULL,
  template TEXT,
  payload TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS saved_drafts_email_idx ON saved_drafts (email);

CREATE TABLE IF NOT EXISTS ai_requests (
  id SERIAL PRIMARY KEY,
  service_code TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  success BOOLEAN NOT NULL,
  latency_ms INTEGER NOT NULL,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  total_tokens INTEGER,
  estimated_cost_usd NUMERIC(12, 6),
  error_code TEXT,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_limits (
  id SERIAL PRIMARY KEY,
  bucket_key TEXT NOT NULL,
  service_code TEXT NOT NULL,
  window_start TIMESTAMP NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (bucket_key, service_code, window_start)
);

CREATE TABLE IF NOT EXISTS service_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS ats_reports (
  id SERIAL PRIMARY KEY,
  visitor_id TEXT,
  email TEXT,
  score INTEGER NOT NULL,
  report_json TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS interview_packs (
  id SERIAL PRIMARY KEY,
  visitor_id TEXT,
  job_title TEXT NOT NULL,
  pack_json TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS service_orders (
  id SERIAL PRIMARY KEY,
  reference TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  service_code TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL,
  amount_naira INTEGER NOT NULL,
  currency TEXT DEFAULT 'NGN' NOT NULL,
  status TEXT DEFAULT 'pending' NOT NULL,
  price_snapshot TEXT NOT NULL,
  payload TEXT NOT NULL,
  paystack_reference TEXT,
  last_error TEXT,
  analysis_count INTEGER DEFAULT 0 NOT NULL,
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS service_orders_email_idx ON service_orders (email, created_at DESC);

CREATE TABLE IF NOT EXISTS jd_match_reports (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL,
  email TEXT NOT NULL,
  reference TEXT NOT NULL,
  cv_hash TEXT NOT NULL,
  jd_hash TEXT NOT NULL,
  score INTEGER NOT NULL,
  report_json TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS jd_match_reports_email_idx ON jd_match_reports (email, created_at DESC);

CREATE TABLE IF NOT EXISTS supporting_statements (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  title TEXT NOT NULL,
  job_title TEXT NOT NULL,
  organisation TEXT,
  template TEXT,
  content TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS supporting_statements_email_idx ON supporting_statements (email, updated_at DESC);

CREATE TABLE IF NOT EXISTS linkedin_optimisations (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS linkedin_optimisations_email_idx ON linkedin_optimisations (email, updated_at DESC);
