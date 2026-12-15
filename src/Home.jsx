import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { fetchHome, fetchPhotos, imageUrl } from "./api.js";
import { EVENTS } from "./config.js";
import { daysUntil, formatDate } from "./dates.js";
import HomeEditor from "./HomeEditor.jsx";
import { useText } from "./i18n.js";
import { RingsIcon } from "./icons.jsx";
import PhotoBlock from "./PhotoBlock.jsx";

const WEDDING = EVENTS.find(({ id }) => id === "wedding");
const KITCHEN_TEA = EVENTS.find(({ id }) => id === "kitchen-tea");

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// The photos guests added for an event, in a random order.
function useGuestPhotos(eventId) {
  const [photos, setPhotos] = useState([]);
  useEffect(() => {
    let current = true;
    fetchPhotos(eventId)
      .then((page) => current && setPhotos(shuffle(page.photos)))
      .catch(() => {}); // the page still works without them
    return () => {
      current = false;
    };
  }, [eventId]);
  return photos;
}

function Cover({ photo }) {
  const text = useText();
  const days = daysUntil(WEDDING.date);
  const date = formatDate(WEDDING.date, text.language);
  return (
    <div className={photo ? "cover with-photo" : "cover"}>
      {photo && <img src={imageUrl(photo.object_key)} alt="" crossOrigin="anonymous" />}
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

// Words with a looping photo block next to them. Without photos, only the words show.
function WithBlock({ photos, start, side, children }) {
  return (
    <section className={photos.length ? `with-block ${side}` : undefined}>
      <div>{children}</div>
      {photos.length > 0 && (
        <PhotoBlock key={`${photos[0].id}-${photos.length}`} photos={photos} start={start} />
      )}
    </section>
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
            <img src={imageUrl(photo.object_key)} alt="" loading="lazy" crossOrigin="anonymous" />
            {caption && <figcaption>{caption}</figcaption>}
          </figure>
        );
      })}
    </section>
  );
}

// Invites people back into one celebration.
function Celebration({ event }) {
  const text = useText();
  const happened = daysUntil(event.date) < 0;
  const words = text.home.celebrations[event.id];
  return (
    <>
      <p className="date">{formatDate(event.date, text.language)}</p>
      <h2>{happened ? words.titleAfter : words.titleBefore}</h2>
      <p>{happened ? words.after : words.before}</p>
      <div className="gallery-actions">
        <a className="button" href={`#/${event.id}`}>
          {text.home.seePhotos}
        </a>
        <a className="button secondary" href={`#/upload?event=${event.id}`}>
          {text.addPhotos}
        </a>
      </div>
    </>
  );
}

export default function Home() {
  const text = useText();
  const { token } = useAdmin();
  const [photos, setPhotos] = useState([]);
  const [editing, setEditing] = useState(false);
  const weddingPhotos = useGuestPhotos(WEDDING.id);
  const kitchenTeaPhotos = useGuestPhotos(KITCHEN_TEA.id);

  // Without its photos the page still works, so a failed load needs no message.
  const reload = useCallback(async () => {
    setPhotos((await fetchHome()).photos);
  }, []);
  useEffect(() => {
    reload().catch(() => {});
  }, [reload]);

  // The admin's photos of the couple fill the blocks of an event that has no photos yet.
  const couple = useMemo(() => shuffle(photos.filter(({ slot }) => slot === "couple")), [photos]);
  const weddingBlock = weddingPhotos.length ? weddingPhotos : couple;
  const kitchenTeaBlock = kitchenTeaPhotos.length ? kitchenTeaPhotos : couple;
  const story = photos.filter(({ slot }) => slot === "story");

  if (token && editing) {
    return <HomeEditor photos={photos} reload={reload} onDone={() => setEditing(false)} />;
  }
  return (
    <>
      <Cover photo={photos.find(({ slot }) => slot === "cover")} />
      <main className="home">
        {token && (
          <button type="button" className="small" onClick={() => setEditing(true)}>
            {text.editor.open}
          </button>
        )}
        <WithBlock photos={kitchenTeaBlock} start={0} side="right">
          <p className="welcome">
            {daysUntil(WEDDING.date) < 0 ? text.home.welcomeAfter : text.home.welcomeBefore}
          </p>
        </WithBlock>
        <Verse verse={text.home.loveVerse} />
        {story.length > 0 && <Story photos={story} />}
        <WithBlock photos={kitchenTeaBlock} start={0.5} side="left">
          <Celebration event={KITCHEN_TEA} />
        </WithBlock>
        <WithBlock photos={weddingBlock} start={0.25} side="right">
          <Celebration event={WEDDING} />
        </WithBlock>
        <WithBlock photos={weddingBlock} start={0.75} side="left">
          <h2>{text.home.thanksTitle}</h2>
          <p>{text.home.thanks}</p>
        </WithBlock>
      </main>
    </>
  );
}
