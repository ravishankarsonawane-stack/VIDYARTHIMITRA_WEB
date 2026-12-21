-- VidyarthiMitra shared-ledger foundation schema (SQLite/D1-compatible).
-- DESIGN ONLY: not deployed and contains no real student/payment records.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  class_name TEXT,
  phone_last4 TEXT,
  fee_config_json TEXT NOT NULL DEFAULT '{}',
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  paid_on TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash','upi','bank_transfer','other')),
  receipt_no TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending','confirmed','voided','failed')),
  source_app TEXT NOT NULL CHECK (source_app IN ('web','android','admin','provider')),
  provider_name TEXT,
  provider_txn_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  confirmed_at TEXT,
  voided_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_student_date ON payments(student_id, paid_on DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_txn
  ON payments(provider_name, provider_txn_id)
  WHERE provider_txn_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS fee_adjustments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('current_fee','old_balance','credit','debit')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise <> 0),
  effective_on TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  reversed_by_adjustment_id TEXT REFERENCES fee_adjustments(id)
);
CREATE INDEX IF NOT EXISTS idx_adjustments_student_date
  ON fee_adjustments(student_id, effective_on DESC);

-- Only SHA-256 token hashes are stored. Raw parent links are generated once and never persisted.
CREATE TABLE IF NOT EXISTS parent_access (
  token_hash TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_parent_access_student ON parent_access(student_id, active);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('admin','provider','system')),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before_json TEXT,
  after_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_events(entity_type, entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reminder_logs (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  reminder_round INTEGER NOT NULL CHECK (reminder_round IN (1,2)),
  balance_snapshot_paise INTEGER NOT NULL CHECK (balance_snapshot_paise > 0),
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp_share','whatsapp_api','other')),
  status TEXT NOT NULL CHECK (status IN ('prepared','sent','failed')),
  created_at TEXT NOT NULL,
  sent_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_reminders_student_round
  ON reminder_logs(student_id, reminder_round, created_at DESC);

CREATE TABLE IF NOT EXISTS webhook_events (
  provider_name TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  received_at TEXT NOT NULL,
  processed_at TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('received','processed','ignored','failed')),
  payload_hash TEXT NOT NULL,
  PRIMARY KEY(provider_name, provider_event_id)
);
