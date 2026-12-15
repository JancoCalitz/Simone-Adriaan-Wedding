import { useEffect, useState } from "react";
import { imageUrl } from "./api.js";

const SECONDS_PER_PHOTO = 5;

async function isLoaded(url) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  try {
    await image.decode();
    return true;
  } catch {
    return false;
  }
}

// A picture that keeps fading to the next photo. Two blocks can share one list:
// start (0 to 1) says how far into the list a block begins, so they differ.
export default function PhotoBlock({ photos, start = 0 }) {
  const [position, setPosition] = useState(() => Math.floor(photos.length * start));
  const [skipped, setSkipped] = useState(0);
  const [previous, setPrevious] = useState(null);
  const current = photos[position % photos.length];

  useEffect(() => {
    const keepStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (photos.length < 2 || keepStill) return;
    let active = true;
    // Slightly different times, so the blocks do not all change at once.
    const seconds = SECONDS_PER_PHOTO + start * 3;
    const timer = setTimeout(async () => {
      if (document.hidden) {
        setPosition(position + photos.length); // the same photo, with a new timer
        return;
      }
      // Wait for the next photo, so a slow signal never shows an empty block.
      const step = 1 + skipped;
      const ready = await isLoaded(imageUrl(photos[(position + step) % photos.length].thumb_key));
      if (!active) return;
      if (ready) {
        setPrevious(current);
        setPosition(position + step);
        setSkipped(0);
      } else {
        setSkipped(step); // a photo that cannot be shown must not stop the others
      }
    }, seconds * 1000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [photos, position, skipped, start, current]);

  return (
    <div className="photo-block">
      {previous && previous !== current && (
        <img src={imageUrl(previous.thumb_key)} alt="" crossOrigin="anonymous" />
      )}
      <img
        key={current.id}
        className="newest"
        src={imageUrl(current.thumb_key)}
        alt=""
        crossOrigin="anonymous"
      />
    </div>
  );
}
