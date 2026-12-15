import { useEffect, useRef, useState } from "react";
import { useText } from "./i18n.js";
import { RingsIcon } from "./icons.jsx";
import { load, save } from "./storage.js";

const SECONDS_PER_VERSE = 30;
const SWIPE_DISTANCE = 40;

// One Bible passage at a time. Every visit starts on the one after the last one seen.
export default function Verses() {
  const text = useText();
  const { verses } = text.home;
  const [index, setIndex] = useState(() => (Number(load("verse") || -1) + 1) % verses.length);
  const touchStart = useRef(null);

  const move = (step) => setIndex((index + step + verses.length) % verses.length);

  useEffect(() => {
    save("verse", String(index));
    // Choosing a passage changes index, so that one also gets its full time.
    const timer = setTimeout(() => setIndex((index + 1) % verses.length), SECONDS_PER_VERSE * 1000);
    return () => clearTimeout(timer);
  }, [index, verses.length]);

  function onTouchEnd(e) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const x = e.changedTouches[0].clientX - start.x;
    const y = e.changedTouches[0].clientY - start.y;
    if (Math.abs(x) > SWIPE_DISTANCE && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1);
  }

  return (
    <section
      className="verses"
      aria-label={text.home.versesLabel}
      onTouchStart={(e) => {
        const [touch] = e.touches;
        touchStart.current = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      }}
      onTouchEnd={onTouchEnd}
    >
      <RingsIcon />
      {/* All passages lie on top of each other, so the box always fits the longest one. */}
      <div className="verse-stack">
        {verses.map((verse, i) => (
          <blockquote key={verse.source} className={i === index ? "current" : undefined}>
            <p>{verse.words}</p>
            <cite>{verse.source}</cite>
          </blockquote>
        ))}
      </div>
      <div className="dots">
        {verses.map((verse, i) => (
          <button
            key={verse.source}
            type="button"
            aria-label={verse.source}
            aria-current={i === index ? "true" : undefined}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </section>
  );
}
