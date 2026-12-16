-- Separate from invitations: a reset can only update an existing account.
CREATE TABLE IF NOT EXISTS account_password_resets (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL UNIQUE,
  account_salt TEXT NOT NULL,
  login TEXT NOT NULL,
  issued_by TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  delivery TEXT NOT NULL CHECK(delivery IN ('email','link')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS account_reset_expiry ON account_password_resets(expires_at);
