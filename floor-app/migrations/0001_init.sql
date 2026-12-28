-- People who can log in. The PIN itself is never stored, only a keyed hash.
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  salt TEXT NOT NULL,
  pin TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
-- Counts login attempts, to stop PIN guessing.
CREATE TABLE tries (
  key TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  at INTEGER NOT NULL,
  until INTEGER NOT NULL
);
-- Every change ever made: who, when, what, and how it looked before.
-- UNIQUE(doc, ver) makes two people saving at the same moment safe: the second
-- one fails, and is checked again against the new balances.
CREATE TABLE entries (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  doc TEXT NOT NULL,
  ver INTEGER NOT NULL,
  at INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  before TEXT,
  UNIQUE (doc, ver)
);
-- One row per order ("o:<OCN>") plus one row "settings" (sizes and reasons).
CREATE TABLE docs (
  key TEXT PRIMARY KEY,
  ver INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  data TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX docs_seq ON docs(seq);
CREATE TABLE pics (id TEXT PRIMARY KEY, data BLOB NOT NULL);
CREATE TABLE user_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  by_user INTEGER NOT NULL,
  what TEXT NOT NULL
);
