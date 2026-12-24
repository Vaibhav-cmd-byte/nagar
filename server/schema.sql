-- Nagar cloud saves. Safe to run again: it never touches rows that are already there.
CREATE TABLE IF NOT EXISTS city (
  id   TEXT    NOT NULL,            -- SHA-256 of the save code. The code itself is never stored.
  slot TEXT    NOT NULL,            -- auto, 1, 2 or 3
  rev  INTEGER NOT NULL,            -- goes up by one with every save, so two phones cannot overwrite each other unseen
  at   INTEGER NOT NULL,            -- when it arrived, in milliseconds
  gone INTEGER NOT NULL DEFAULT 0,  -- 1 after the player deleted the online copy
  ck   TEXT    NOT NULL,            -- the save's own checksum
  sum  TEXT    NOT NULL,            -- name, people and month, shown before a city is opened
  data TEXT    NOT NULL,            -- the save, exactly as the game wrote it
  PRIMARY KEY (id, slot)
);
-- How many new codes one network made today, so nobody can fill the database. Older days are cleared.
CREATE TABLE IF NOT EXISTS fresh (
  day INTEGER NOT NULL,
  who TEXT    NOT NULL,
  n   INTEGER NOT NULL,
  PRIMARY KEY (day, who)
) WITHOUT ROWID;
