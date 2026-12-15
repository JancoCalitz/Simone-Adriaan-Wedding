-- Photos the admin picks for the home screen. slot: 'cover', 'story', 'card-wedding', 'card-kitchen-tea'.
CREATE TABLE home_photos (
  id TEXT PRIMARY KEY,
  slot TEXT NOT NULL,
  object_key TEXT NOT NULL,
  thumb_key TEXT NOT NULL,
  caption_en TEXT NOT NULL DEFAULT '',
  caption_af TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL
);

-- Notes that guests leave for the couple.
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  guest_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_messages_created ON messages(created_at, id);
