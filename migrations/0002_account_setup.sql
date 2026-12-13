CREATE TABLE IF NOT EXISTS account_registration (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  mode TEXT NOT NULL CHECK (mode IN ('invite', 'public'))
);
CREATE TABLE IF NOT EXISTS account_setup_links (
  token_hash TEXT PRIMARY KEY,
  login TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('invite', 'public')),
  delivery TEXT NOT NULL DEFAULT 'email' CHECK (delivery IN ('email', 'link')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  sent_at INTEGER,
  claimed_account_id TEXT
);
CREATE INDEX IF NOT EXISTS account_setup_login ON account_setup_links(login, purpose, created_at);
CREATE INDEX IF NOT EXISTS account_setup_expiry ON account_setup_links(expires_at);
CREATE TABLE IF NOT EXISTS account_email_verifications (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  verified_at INTEGER NOT NULL
);
