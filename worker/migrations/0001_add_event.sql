-- Which celebration a photo belongs to: 'wedding' or 'kitchen-tea' (kitchen tea / bachelors).
ALTER TABLE photos ADD COLUMN event TEXT NOT NULL DEFAULT 'wedding';
CREATE INDEX idx_photos_event_taken ON photos(event, taken_at, id);
