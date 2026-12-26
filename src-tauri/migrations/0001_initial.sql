PRAGMA foreign_keys = ON;

-- ============================================================================
-- EVENTS — things that occupy a specific time interval on the calendar.
-- ============================================================================
CREATE TABLE events (
  id                    TEXT PRIMARY KEY,
  title                 TEXT NOT NULL,
  description           TEXT,
  start_at              TEXT NOT NULL, -- ISO-8601 UTC instant
  end_at                TEXT NOT NULL, -- ISO-8601 UTC instant
  all_day               INTEGER NOT NULL DEFAULT 0,
  all_day_date          TEXT,          -- local date 'YYYY-MM-DD' when all_day = 1
  timezone              TEXT NOT NULL DEFAULT 'UTC', -- IANA tz the event was authored in; anchors recurrence expansion
  location              TEXT,
  url                   TEXT,
  color                 TEXT,          -- category color token, e.g. 'blue' | 'green' | ...
  recurrence_rule       TEXT,          -- RRULE string (RFC 5545), NULL = single event
  notes                 TEXT,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
);

CREATE INDEX idx_events_start ON events(start_at);
CREATE INDEX idx_events_end ON events(end_at);

-- Per-occurrence exceptions to a recurring event. Identified by the
-- occurrence's *original* (un-overridden) start instant. The parent
-- recurrence series (events.recurrence_rule) is never mutated by an override.
CREATE TABLE event_overrides (
  id                    TEXT PRIMARY KEY,
  event_id              TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  original_start_at     TEXT NOT NULL, -- ISO-8601 UTC instant of the unmodified occurrence
  is_cancelled          INTEGER NOT NULL DEFAULT 0,
  override_start_at     TEXT,
  override_end_at       TEXT,
  override_title        TEXT,
  override_location     TEXT,
  override_notes        TEXT,
  override_color        TEXT,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL,
  UNIQUE(event_id, original_start_at)
);

CREATE INDEX idx_event_overrides_event ON event_overrides(event_id);

-- ============================================================================
-- DAY NOTES — one free-form rich-text document per calendar date. Content is
-- sanitized HTML from the notes editor (text formatting, links, embedded
-- images as data URIs). A date with no note simply has no row.
-- ============================================================================
CREATE TABLE day_notes (
  date        TEXT PRIMARY KEY, -- local date 'YYYY-MM-DD'
  content     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- ============================================================================
-- SETTINGS — single-row key/value store
-- ============================================================================
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
