-- RoadAssist Neon PostgreSQL Schema
-- Run this migration once against your Neon database before deploying or testing /api/incidents.

CREATE TABLE IF NOT EXISTS incidents (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL DEFAULT 'user-report',
  label TEXT NOT NULL DEFAULT 'Pothole',
  confidence DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (confidence >= 0 AND confidence <= 1),
  size_label TEXT NOT NULL DEFAULT 'Medium' CHECK (size_label IN ('Small', 'Medium', 'Large', 'Unknown')),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  status TEXT NOT NULL DEFAULT 'Needs review' CHECK (status IN ('Needs review', 'Verified', 'Resolved', 'Rejected')),
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_data BYTEA
);

CREATE INDEX IF NOT EXISTS idx_incidents_active_created
  ON incidents (created_at DESC)
  WHERE LOWER(status) NOT IN ('resolved', 'rejected');

CREATE INDEX IF NOT EXISTS idx_incidents_geo
  ON incidents (latitude, longitude);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_id TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT,
  picture TEXT,
  role TEXT NOT NULL DEFAULT 'operator',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS picture TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_email
  ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_google_id
  ON users (google_id);

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(name) <= 100),
  email TEXT NOT NULL CHECK (char_length(email) <= 160),
  message TEXT NOT NULL CHECK (char_length(message) <= 2000),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'resolved')),
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON contact_messages (status, created_at DESC);
