import { useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { changeHome, imageUrl, uploadHomePhoto } from "./api.js";
import { useText } from "./i18n.js";
import { preparePhoto } from "./preparePhoto.js";

// The limits must match HOME_SLOTS in worker/src/index.js.
const SLOTS = [
  { id: "cover", limit: 5 },
  { id: "story", limit: 8 },
  { id: "moments", limit: 12 },
  { id: "card-wedding", limit: 1 },
  { id: "card-kitchen-tea", limit: 1 },
];
const HOME_PHOTO_EDGE = 2000; // smaller than guest photos, so the home screen opens quickly

export default function HomeEditor({ photos, reload, onDone }) {
  const text = useText().editor;
  const { token, setToken } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null); // { text, failed }

  async function run(work) {
    setBusy(true);
    setNotice(null);
    try {
      await work();
      setNotice({ text: text.saved });
    } catch (error) {
      if (error.status === 401) setToken(""); // the login expired
      setNotice({ text: text.failed, failed: true });
    }
    // Also after a failure: some of the photos may have been saved.
    await reload().catch(() => {});
    setBusy(false);
  }

  function add(e, slot, room) {
    const files = [...e.target.files].slice(0, room);
    e.target.value = "";
    if (!files.length) return;
    run(async () => {
      for (const file of files) {
        const prepared = await preparePhoto(file, HOME_PHOTO_EDGE);
        await uploadHomePhoto({ id: crypto.randomUUID(), slot, prepared, token });
      }
    });
  }

  function move(items, from, to) {
    const ids = items.map(({ id }) => id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    run(() => changeHome({ action: "order", ids }, token));
  }

  function remove(id) {
    if (window.confirm(text.confirmRemove)) run(() => changeHome({ action: "delete", id }, token));
  }

  function saveCaption(e, id) {
    e.preventDefault();
    const { caption_en, caption_af } = Object.fromEntries(new FormData(e.currentTarget));
    run(() => changeHome({ action: "caption", id, caption_en, caption_af }, token));
  }

  return (
    <main className="editor">
      <div className="gallery-heading">
        <h1>{text.open}</h1>
        <button type="button" onClick={onDone}>
          {text.done}
        </button>
      </div>
      <p role="status" className="editor-notice">
        {busy ? text.saving : !notice?.failed && notice?.text}
      </p>
      {!busy && notice?.failed && <p role="alert">{notice.text}</p>}

      {SLOTS.map(({ id: slot, limit }) => {
        const items = photos.filter((photo) => photo.slot === slot);
        const room = limit - items.length;
        return (
          <section key={slot}>
            <h2>{text.slots[slot].title}</h2>
            <p>{text.slots[slot].hint}</p>
            <ul>
              {items.map((photo, index) => (
                <li key={photo.id} className="editor-item">
                  <img src={imageUrl(photo.thumb_key)} alt="" crossOrigin="anonymous" />
                  <div>
                    {slot === "story" && (
                      <form onSubmit={(e) => saveCaption(e, photo.id)}>
                        <label>
                          {text.captionEnglish}
                          <input
                            name="caption_en"
                            defaultValue={photo.caption_en}
                            maxLength={300}
                          />
                        </label>
                        <label>
                          {text.captionAfrikaans}
                          <input
                            name="caption_af"
                            defaultValue={photo.caption_af}
                            maxLength={300}
                          />
                        </label>
                        <button type="submit" className="small" disabled={busy}>
                          {text.saveWords}
                        </button>
                      </form>
                    )}
                    <div className="gallery-actions">
                      {items.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="small"
                            aria-label={text.earlier}
                            disabled={busy || index === 0}
                            onClick={() => move(items, index, index - 1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="small"
                            aria-label={text.later}
                            disabled={busy || index === items.length - 1}
                            onClick={() => move(items, index, index + 1)}
                          >
                            ↓
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="small"
                        disabled={busy}
                        onClick={() => remove(photo.id)}
                      >
                        {text.remove}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {room > 0 && (
              <fieldset disabled={busy}>
                <label className="button secondary file-picker">
                  {text.add}
                  <input
                    type="file"
                    accept="image/*"
                    multiple={limit > 1}
                    aria-label={`${text.add}: ${text.slots[slot].title}`}
                    onChange={(e) => add(e, slot, room)}
                  />
                </label>
              </fieldset>
            )}
          </section>
        );
      })}
    </main>
  );
}
