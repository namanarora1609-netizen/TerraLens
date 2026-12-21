import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const dbPath =
  process.env.TERRALENS_DB_PATH || path.join(process.cwd(), "data", "terralens.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const globalForDb = globalThis as unknown as { __terralensDb?: Database.Database };

export const db = globalForDb.__terralensDb ?? new Database(dbPath);
globalForDb.__terralensDb = db;

db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS queries (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  place_query TEXT NOT NULL,
  place_resolved TEXT NOT NULL,
  geocode_fallback INTEGER NOT NULL DEFAULT 0,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  bbox TEXT NOT NULL,
  left_capture TEXT,
  right_capture TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS captures (
  query_id TEXT NOT NULL REFERENCES queries(id),
  capture_id TEXT NOT NULL,
  collection TEXT NOT NULL,
  source_label TEXT NOT NULL,
  datetime TEXT NOT NULL,
  cloud_cover REAL,
  tile_template TEXT,
  preview_url TEXT,
  visual_href TEXT,
  PRIMARY KEY (query_id, capture_id)
);

CREATE INDEX IF NOT EXISTS idx_captures_query ON captures(query_id);
CREATE INDEX IF NOT EXISTS idx_queries_created ON queries(created_at);

-- Phase 2: AI analyst layer
CREATE TABLE IF NOT EXISTS analyses (
  query_id TEXT PRIMARY KEY REFERENCES queries(id),
  plan_json TEXT NOT NULL,
  observations_json TEXT NOT NULL,
  verdict TEXT NOT NULL,
  answer_md TEXT NOT NULL,
  confidence TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS model_calls (
  id TEXT PRIMARY KEY,
  query_id TEXT NOT NULL REFERENCES queries(id),
  stage TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_chars INTEGER NOT NULL,
  response_chars INTEGER NOT NULL,
  images_sent INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL,
  ok INTEGER NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_model_calls_query ON model_calls(query_id);

CREATE TABLE IF NOT EXISTS images_used (
  id TEXT PRIMARY KEY,
  query_id TEXT NOT NULL REFERENCES queries(id),
  capture_id TEXT NOT NULL,
  url TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_images_used_query ON images_used(query_id);

-- Phase 3: accounts, credits, tracks, readings
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  credits INTEGER NOT NULL DEFAULT 1000,
  credits_month TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_codes (
  email TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  balance_after INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_credit_events_user ON credit_events(user_id);

CREATE TABLE IF NOT EXISTS tracks (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  name TEXT NOT NULL,
  place_resolved TEXT NOT NULL,
  bbox TEXT NOT NULL,
  standing_question TEXT NOT NULL,
  cadence_days INTEGER NOT NULL DEFAULT 5,
  last_capture_datetime TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS readings (
  id TEXT PRIMARY KEY,
  track_id TEXT NOT NULL REFERENCES tracks(id),
  left_capture_id TEXT,
  right_capture_id TEXT,
  verdict TEXT NOT NULL,
  answer_md TEXT NOT NULL,
  confidence TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  evidence_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_readings_track ON readings(track_id);

CREATE TABLE IF NOT EXISTS email_log (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  kind TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TEXT NOT NULL
);
`);
