-- 02 Innovation Lab WhatsApp Financial Accounting Database Schema

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT '02_LAB',
  chat_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('INCOME', 'EXPENSE')),
  amount REAL NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  payer_or_payee TEXT,
  transaction_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'COMMITTED',
  raw_message TEXT,
  reference_number TEXT
);

CREATE TABLE IF NOT EXISTS debts_receivables (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT '02_LAB',
  chat_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  amount_due REAL NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'UNPAID' CHECK(status IN ('UNPAID', 'SETTLED', 'POSTPONED')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS upcoming_liabilities (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT '02_LAB',
  title TEXT NOT NULL,
  amount REAL NOT NULL,
  due_date TEXT NOT NULL,
  category TEXT NOT NULL, -- e.g. SALARIES, TAX, UTILITIES
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'DISBURSED', 'CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pending_poll_actions (
  poll_id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL,
  action_type TEXT NOT NULL, -- OCR_CONFIRMATION, DUPLICATE_RESOLUTION, DEBT_SETTLEMENT, LIABILITY_PAYMENT
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS authorized_users (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT '02_LAB',
  phone_number TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'STAFF' CHECK(role IN ('ADMIN', 'STAFF')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(company_id, phone_number)
);
