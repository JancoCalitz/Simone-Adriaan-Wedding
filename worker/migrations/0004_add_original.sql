-- The full-size file that guests download. Empty for photos uploaded before this existed.
ALTER TABLE photos ADD COLUMN original_key TEXT;
ALTER TABLE photos ADD COLUMN original_bytes INTEGER;
