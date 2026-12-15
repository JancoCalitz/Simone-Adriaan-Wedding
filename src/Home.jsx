import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { fetchHome, fetchPhotos, imageUrl } from "./api.js";
import { EVENTS } from "./config.js";
import { daysUntil, formatDate } from "./dates.js";
import HomeEditor from "./HomeEditor.jsx";
import { useText } from "./i18n.js";
import { RingsIcon } from "./icons.jsx";

const COVER_SECONDS = 7;
const RECENT_PHOTOS = 6;
const WEDDING = EVENTS.find(({ id }) => id === "wedding");
const IN_ORDER = [...EVENTS].sort((a, b) => a.date.localeCompare(b.date));

function Photo({ photo, size = "object_key", alt = "" }) {
  return <img src={imageUrl(photo[size])} alt={alt} loading="lazy" crossOrigin="anonymous" />;
}

function Cover({ photos }) {
  const text = useText();
  const [turn, setTurn] = useState(0);
  const days = daysUntil(WEDDING.date);
  const date = formatDate(WEDDING.date, text.language);

  useEffect(() => {
    const keepStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (photos.length < 2 || keepStill) return;
    const timer = setInterval(() => setTurn((current) => current + 1), COVER_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [photos.length]);

  return (
    <div className={photos.length ? "cover with-photo" : "cover"}>
      {/* Only the current and the next photo are fetched, to save mobile data. */}
      {photos.slice(0, turn + 2).map((photo, index) => (
        <img
          key={photo.id}
          className={index === turn % photos.length ? "showing" : ""}
          src={imageUrl(photo.object_key)}
          alt=""
          crossOrigin="anonymous"
        />
      ))}
      <div className="cover-text">
        <h1>Simonè & Adriaan</h1>
        <p>{days < 0 ? text.home.married(date) : date}</p>
        {days >= 0 && <p className="countdown">{days === 0 ? text.today : text.countdown(days)}</p>}
        <a className="button" href={`#/upload?event=${WEDDING.id}`}>
          {text.addPhotos}
        </a>
      </div>
    </div>
  );
}

function Verse({ verse }) {
  return (
    <blockquote className="verse">
      <RingsIcon />
      <p>{verse.words}</p>
      <cite>{verse.source}</cite>
    </blockquote>
  );
}

function Story({ photos }) {
  const text = useText();
  return (
    <section className="story">
      <h2>{text.home.story}</h2>
      {photos.map((photo) => {
        const caption = photo[`caption_${text.language}`] || photo.caption_en || photo.caption_af;
        return (
          <figure key={photo.id}>
            <Photo photo={photo} />
            {caption && <figcaption>{caption}</figcaption>}
          </figure>
        );
      })}
    </section>
  );
}

// Invites people back into one celebration. The small photos are the newest ones
// that guests uploaded, so this fills itself.
function Celebration({ event, photo }) {
  const text = useText();
  const [recent, setRecent] = useState([]);
  const happened = daysUntil(event.date) < 0;
  const words = text.home.celebrations[event.id];

  useEffect(() => {
    let current = true;
    fetchPhotos(event.id)
      .then(({ photos }) => current && setRecent(photos.slice(0, RECENT_PHOTOS)))
      .catch(() => {}); // the words and the link still work without them
    return () => {
      current = false;
    };
  }, [event.id]);

  return (
    <section className={photo ? "celebration with-photo" : "celebration"}>
      {photo && <Photo photo={photo} />}
      <div>
        <p className="date">{formatDate(event.date, text.language)}</p>
        <h2>{happened ? words.titleAfter : words.titleBefore}</h2>
        <p>{happened ? words.after : words.before}</p>
        {recent.length > 0 && (
          <a className="recent" href={`#/${event.id}`} aria-label={text.home.seePhotos}>
            {recent.map((item) => (
              <Photo key={item.id} photo={item} size="thumb_key" />
            ))}
          </a>
        )}
        <div className="gallery-actions">
          <a className="button" href={`#/${event.id}`}>
            {text.home.seePhotos}
          </a>
          <a className="button secondary" href={`#/upload?event=${event.id}`}>
            {text.addPhotos}
          </a>
        </div>
      </div>
    </section>
  );
}

function Moments({ photos }) {
  const text = useText();
  return (
    <section>
      <h2>{text.home.moments}</h2>
      <div className="moments">
        {photos.map((photo) => (
          <Photo key={photo.id} photo={photo} />
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const text = useText();
  const { token } = useAdmin();
  const [photos, setPhotos] = useState([]);
  const [editing, setEditing] = useState(false);

  // Without its photos the page still works, so a failed load needs no message.
  const reload = useCallback(async () => {
    setPhotos((await fetchHome()).photos);
  }, []);
  useEffect(() => {
    reload().catch(() => {});
  }, [reload]);

  const inSlot = (slot) => photos.filter((photo) => photo.slot === slot);
  const story = inSlot("story");
  const moments = inSlot("moments");

  if (token && editing) {
    return <HomeEditor photos={photos} reload={reload} onDone={() => setEditing(false)} />;
  }
  return (
    <>
      <Cover photos={inSlot("cover")} />
      <main className="home">
        {token && (
          <button type="button" className="small" onClick={() => setEditing(true)}>
            {text.editor.open}
          </button>
        )}
        <p className="welcome">
          {daysUntil(WEDDING.date) < 0 ? text.home.welcomeAfter : text.home.welcomeBefore}
        </p>
        <Verse verse={text.home.loveVerse} />
        {story.length > 0 && <Story photos={story} />}
        {IN_ORDER.map((event) => (
          <Celebration key={event.id} event={event} photo={inSlot(`card-${event.id}`)[0]} />
        ))}
        {moments.length > 0 && <Moments photos={moments} />}
        <section className="blessing">
          <h2>{text.home.blessingTitle}</h2>
          <p>{text.home.prayer}</p>
          <Verse verse={text.home.blessingVerse} />
        </section>
      </main>
    </>
  );
}
