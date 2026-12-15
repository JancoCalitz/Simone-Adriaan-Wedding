import { useEffect, useRef, useState } from "react";
import { imageUrl } from "./api.js";
import { TIME_ZONE } from "./config.js";
import DownloadButton from "./DownloadButton.jsx";
import { useText } from "./i18n.js";

const SWIPE_DISTANCE = 50;

const timeTaken = (photo) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, timeStyle: "short" }).format(
    new Date(photo.taken_at),
  );

const isZoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.05;

export default function Lightbox({ photos, index, onMove, onClose, actions }) {
  const text = useText();
  const dialog = useRef(null);
  const touchStart = useRef(null);
  const [drag, setDrag] = useState(0);
  const photo = photos[index];
  const hasPrevious = index > 0;
  const hasNext = index < photos.length - 1;

  function move(step) {
    if (step < 0 ? hasPrevious : hasNext) onMove(index + step);
  }

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Fetch the neighbours early so that swiping feels instant.
  useEffect(() => {
    for (const neighbour of [photos[index + 1], photos[index - 1]]) {
      if (!neighbour) continue;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = imageUrl(neighbour.object_key);
    }
  }, [photos, index]);

  function onTouchStart(e) {
    const oneFinger = e.touches.length === 1 && !isZoomedIn();
    touchStart.current = oneFinger ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    setDrag(0);
  }

  function onTouchMove(e) {
    if (!touchStart.current) return;
    const x = e.touches[0].clientX - touchStart.current.x;
    const y = e.touches[0].clientY - touchStart.current.y;
    setDrag(Math.abs(x) > Math.abs(y) ? x : 0);
  }

  function onTouchEnd() {
    if (touchStart.current && Math.abs(drag) > SWIPE_DISTANCE) move(drag < 0 ? 1 : -1);
    touchStart.current = null;
    setDrag(0);
  }

  return (
    <dialog
      ref={dialog}
      className="lightbox"
      aria-label={text.photoBy(photo.guest_name)}
      onClose={onClose}
    >
      <div className="lightbox-top">
        <p>
          {photo.guest_name} · {timeTaken(photo)}
        </p>
        <button type="button" aria-label={text.close} onClick={() => dialog.current.close()}>
          ✕
        </button>
      </div>

      <div
        className="stage"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        {/* The small version shows straight away while the full one loads on top. */}
        <div key={photo.id} style={{ transform: `translateX(${drag}px)`, height: "100%" }}>
          <img src={imageUrl(photo.thumb_key)} alt="" crossOrigin="anonymous" />
          <img
            src={imageUrl(photo.object_key)}
            alt={text.photoBy(photo.guest_name)}
            crossOrigin="anonymous"
          />
        </div>
      </div>

      <div className="lightbox-bottom">
        <button
          type="button"
          className="arrow previous"
          aria-label={text.previous}
          disabled={!hasPrevious}
          onClick={() => move(-1)}
        >
          ‹
        </button>
        <div className="lightbox-actions">
          <DownloadButton key={photo.id} photos={[photo]} />
          {actions(photo)}
        </div>
        <button
          type="button"
          className="arrow next"
          aria-label={text.next}
          disabled={!hasNext}
          onClick={() => move(1)}
        >
          ›
        </button>
      </div>
    </dialog>
  );
}
