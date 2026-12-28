-- The one park of an account, as its last upload left it.
CREATE TABLE parks (
  account_id TEXT PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
  -- Goes up by one with every upload, so a device knows whether another one has played since.
  rev INTEGER NOT NULL,
  -- The random name of the upload: a device whose answer got lost finds its own upload by it.
  mark TEXT NOT NULL,
  -- What a player choosing between two parks sees, and the save version the game needs to open it.
  version INTEGER NOT NULL,
  level INTEGER NOT NULL,
  coins REAL NOT NULL,
  played_at INTEGER NOT NULL,
  -- The save itself, as the game packed it (src/sync/pack.ts); the server never looks into it.
  data TEXT NOT NULL
) STRICT;

-- The mark of the last upload taken from this browser: when its answer got lost and another device has played since, the
-- browser still learns that its own park had arrived.
ALTER TABLE sessions ADD COLUMN upload_mark TEXT;
