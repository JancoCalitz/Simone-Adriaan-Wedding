import { useEffect, useState } from "react";
import { BadCodeError, uploadPhoto } from "./api.js";
import { EVENTS } from "./config.js";
import { useText } from "./i18n.js";
import { preparePhoto } from "./preparePhoto.js";
import { load, save } from "./storage.js";

const canSend = (item) => item.status === "waiting" || item.status === "failed";

async function sendPhoto(item, details) {
  let prepared;
  try {
    prepared = await preparePhoto(item.file);
  } catch {
    return "unreadable";
  }
  try {
    await uploadPhoto({ id: item.id, prepared, ...details });
    return "done";
  } catch (error) {
    if (error instanceof BadCodeError) throw error;
    return "failed";
  }
}

export default function Upload({ initialEvent }) {
  const text = useText();
  const [name, setName] = useState(() => load("name"));
  const [event, setEvent] = useState(initialEvent);
  const [code, setCode] = useState(() => load("code"));
  const [askForCode, setAskForCode] = useState(() => !load("code"));
  const [badCode, setBadCode] = useState(false);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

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
    const details = { guestName: name.trim(), event, code: code.trim() };
    if (!details.guestName || !details.code) return;
    save("name", details.guestName);
    setBadCode(false);
    setBusy(true);

    // One at a time: phones run out of memory decoding several large photos at once.
    for (const item of items.filter(canSend)) {
      setStatus(item.id, "working");
      try {
        const result = await sendPhoto(item, details);
        setStatus(item.id, result);
        if (result === "done") {
          save("code", details.code);
          setAskForCode(false);
        }
      } catch {
        setStatus(item.id, "waiting");
        setBadCode(true);
        setAskForCode(true);
        break;
      }
    }
    setBusy(false);
  }

  return (
    <main>
      <a href={`#/${event}`}>← {text.back}</a>
      <h1>{text.addPhotos}</h1>

      <form onSubmit={submit}>
        <fieldset disabled={busy}>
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
          </fieldset>

          {askForCode && (
            <label>
              {text.uploadCode}
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoCapitalize="none"
                autoComplete="off"
                required
              />
            </label>
          )}
          {badCode && <p role="alert">{text.badCode}</p>}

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
          {!busy && done > 0 && done === items.length && <p className="thanks">{text.allDone}</p>}
        </div>

        {!busy && sendable > 0 && (
          <button type="submit">{failed === sendable ? text.retry : text.upload(sendable)}</button>
        )}
      </form>

      <p className="hint">{text.later}</p>
    </main>
  );
}
