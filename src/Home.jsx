import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { fetchHome, imageUrl } from "./api.js";
import { EVENTS } from "./config.js";
import { daysUntil } from "./dates.js";
import HomeEditor from "./HomeEditor.jsx";
import { useText } from "./i18n.js";
import Messages from "./Messages.jsx";

const COVER_SECONDS = 7;
const WEDDING = EVENTS[0];

function Cover({ photos }) {
  const text = useText();
  const [turn, setTurn] = useState(0);
  const days = daysUntil(WEDDING.date);
  const { date } = text.events[WEDDING.id];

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

function Story({ photos }) {
  const text = useText();
  return (
    <section className="story">
      <h2>{text.home.story}</h2>
      {photos.map((photo) => {
        const caption = photo[`caption_${text.language}`] || photo.caption_en || photo.caption_af;
        return (
          <figure key={photo.id}>
            <img src={imageUrl(photo.object_key)} alt="" loading="lazy" crossOrigin="anonymous" />
            {caption && <figcaption>{caption}</figcaption>}
          </figure>
        );
      })}
    </section>
  );
}

function EventCards({ photos }) {
  const text = useText();
  return (
    <section>
      <h2>{text.home.days}</h2>
      <div className="event-cards">
        {EVENTS.map(({ id }) => {
          const photo = photos.find(({ slot }) => slot === `card-${id}`);
          return (
            <a key={id} href={`#/${id}`} className={photo ? "event-card with-photo" : "event-card"}>
              {photo && (
                <img
                  src={imageUrl(photo.object_key)}
                  alt=""
                  loading="lazy"
                  crossOrigin="anonymous"
                />
              )}
              <span className="event-card-text">
                <strong>{text.events[id].title}</strong>
                <span>{text.events[id].date}</span>
                <span>{text.home.seePhotos} →</span>
              </span>
            </a>
          );
        })}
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
          {daysUntil(WEDDING.date) < 0 ? text.home.welcomeAfter : text.home.welcome}
        </p>
        <p className="for-guests">{text.home.forGuests}</p>
        {story.length > 0 && <Story photos={story} />}
        <EventCards photos={photos} />
        <Messages />
      </main>
    </>
  );
}
