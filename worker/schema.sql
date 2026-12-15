CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL,
  thumb_key TEXT,
  guest_name TEXT, -- no longer used: photos show no names
  kind TEXT DEFAULT 'photo',
  moment TEXT,
  taken_at TEXT,
  uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  width INTEGER,
  height INTEGER,
  hidden INTEGER DEFAULT 0
);
CREATE INDEX idx_photos_taken ON photos(taken_at);
