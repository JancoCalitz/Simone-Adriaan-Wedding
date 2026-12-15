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
  const [previous, setPrevious] = useState(null);
  const current = photos[position % photos.length];

  useEffect(() => {
    const keepStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (photos.length < 2 || keepStill) return;
    let active = true;
    // Slightly different times, so the blocks do not all change at once.
    const seconds = SECONDS_PER_PHOTO + start * 3;
    const timer = setTimeout(async () => {
      // Wait for the next photo, so a slow signal never shows an empty block.
      const next = photos[(position + 1) % photos.length];
      const ready = !document.hidden && (await isLoaded(imageUrl(next.thumb_key)));
      if (!active) return;
      if (ready) setPrevious(current);
      setPosition(ready ? position + 1 : position + photos.length); // otherwise stay and try again
    }, seconds * 1000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [photos, position, start, current]);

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
