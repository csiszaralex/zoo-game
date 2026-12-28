-- An account is a Google sign-in: only Google's own id of the person is kept, no name and no address.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  -- The last day (days since the epoch, UTC) the account was seen, for counting the players of a day.
  seen_day INTEGER NOT NULL
) STRICT;
CREATE INDEX accounts_seen_day ON accounts (seen_day);

-- A signed-in browser. The cookie holds the token, the table only its SHA-256.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_account ON sessions (account_id);
CREATE INDEX sessions_expires ON sessions (expires_at);
