import { useEffect, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { uploadPhoto, uploadRotatingPhoto } from "./api.js";
import { EVENTS } from "./config.js";
import { useText } from "./i18n.js";
import { preparePhoto } from "./preparePhoto.js";
import { load, save } from "./storage.js";
import UploadDone from "./UploadDone.jsx";

// The admin's extra choice: photos for the rotating blocks on the home page.
const HOME = "home";
const ROTATING_PHOTO_EDGE = 1200; // the blocks are small, so this opens quickly

const canSend = (item) => item.status === "waiting" || item.status === "failed";

async function sendPhoto(item, { guestName, event, token, onLoginExpired }) {
  const forHome = event === HOME;
  let prepared;
  try {
    prepared = await preparePhoto(item.file, forHome ? ROTATING_PHOTO_EDGE : undefined);
  } catch {
    return "unreadable";
  }
  try {
    if (forHome) await uploadRotatingPhoto({ id: item.id, prepared, token });
    else await uploadPhoto({ id: item.id, prepared, guestName, event });
    return "done";
  } catch (error) {
    if (forHome && error.status === 401) onLoginExpired();
    return "failed";
  }
}

export default function Upload({ initialEvent }) {
  const text = useText();
  const { token, setToken } = useAdmin();
  const [name, setName] = useState(() => load("name"));
  const [event, setEvent] = useState(initialEvent);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

  const forHome = event === HOME;
  const needsLogin = forHome && !token;

  const done = items.filter((item) => item.status === "done").length;
  const failed = items.filter((item) => item.status === "failed").length;
  const sendable = items.filter(canSend).length;

  useEffect(() => {
    if (!busy) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function addFiles(e) {
    const added = [...e.target.files].map((file) => ({
      id: crypto.randomUUID(),
      file,
      status: "waiting",
    }));
    e.target.value = ""; // lets the same photo be picked again
    setItems((current) => [...current.filter((item) => item.status !== "done"), ...added]);
  }

  const setStatus = (id, status) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));

  async function submit(e) {
    e.preventDefault();
    const guestName = name.trim();
    if (needsLogin || (!forHome && !guestName)) return;
    if (!forHome) save("name", guestName);
    const details = { guestName, event, token, onLoginExpired: () => setToken("") };
    setBusy(true);

    // One at a time: phones run out of memory decoding several large photos at once.
    for (const item of items.filter(canSend)) {
      setStatus(item.id, "working");
      setStatus(item.id, await sendPhoto(item, details));
    }
    setBusy(false);
  }

  return (
    <main>
      <a href={forHome ? "#/" : `#/${event}`}>← {text.back}</a>
      <h1>{text.addPhotos}</h1>

      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {!forHome && (
            <label>
              {text.yourName}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoComplete="name"
                required
              />
            </label>
          )}

          <fieldset className="choices">
            <legend>{text.whichEvent}</legend>
            {EVENTS.map(({ id }) => (
              <label key={id}>
                <input
                  type="radio"
                  name="event"
                  checked={event === id}
                  onChange={() => setEvent(id)}
                />
                {text.events[id].tab}
              </label>
            ))}
            {(token || forHome) && (
              <label>
                <input
                  type="radio"
                  name="event"
                  checked={forHome}
                  onChange={() => setEvent(HOME)}
                />
                {text.admin.homePhotos}
              </label>
            )}
          </fieldset>
          {needsLogin && <p role="alert">{text.admin.logInAgain}</p>}

          <label className="button secondary file-picker">
            {text.choosePhotos}
            <input type="file" accept="image/*" multiple onChange={addFiles} />
          </label>
        </fieldset>

        <ul className="files">
          {items.map((item) => (
            <li key={item.id}>
              <span className="file-name">{item.file.name}</span>
              <span className={`status ${item.status}`}>{text.status[item.status]}</span>
              {!busy && item.status !== "done" && (
                <button
                  type="button"
                  className="quiet"
                  aria-label={`${text.remove} ${item.file.name}`}
                  onClick={() => setItems((all) => all.filter((other) => other.id !== item.id))}
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>

        <div role="status">
          {(busy || done > 0) && <p>{text.progress(done, items.length)}</p>}
          {busy && <p>{text.keepOpen}</p>}
          {!busy && failed > 0 && <p>{text.someFailed(failed)}</p>}
        </div>

        {!busy && sendable > 0 && !needsLogin && (
          <button type="submit">{failed === sendable ? text.retry : text.upload(sendable)}</button>
        )}
      </form>

      <p className="hint">{text.later}</p>

      {!busy && done > 0 && done === items.length && (
        <UploadDone count={done} page={forHome ? "" : event} onAddMore={() => setItems([])} />
      )}
    </main>
  );
}
