-- ============================================================================
-- TODOS — one simple global checklist. No dates, no projects, no priorities:
-- just a title and done/not-done. (Not to be confused with day_notes, which
-- is free-form text per calendar date.)
-- ============================================================================
CREATE TABLE todos (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  is_done       INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  completed_at  TEXT
);

CREATE INDEX idx_todos_is_done ON todos(is_done);
