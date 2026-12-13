CREATE TRIGGER IF NOT EXISTS require_account_setup
BEFORE INSERT ON accounts
WHEN NOT EXISTS (
  SELECT 1 FROM account_setup_links
  WHERE login = NEW.login AND claimed_account_id = NEW.id
)
BEGIN
  SELECT RAISE(ABORT, 'Account setup required');
END;
