import { useCallback, useEffect, useRef, useState } from "react";
import { useAdmin } from "./Admin.jsx";
import { changePhotos, fetchPhotos, imageUrl } from "./api.js";
import DownloadButton from "./DownloadButton.jsx";
import { isTooLarge, MAX_DOWNLOAD } from "./download.js";
import { timeTaken } from "./dates.js";
import { useText } from "./i18n.js";
import { RefreshIcon } from "./icons.jsx";
import Lightbox from "./Lightbox.jsx";

// Every check counts towards Cloudflare's daily request limit, so not more often.
const SECONDS_BETWEEN_CHECKS = 30;

const sameList = (a, b) => a.length === b.length && a.every(({ id }, i) => id === b[i].id);

export default function Gallery({ event }) {
  const text = useText();
  const { token, setToken } = useAdmin();
  const [wantRemoved, setWantRemoved] = useState(false);
  const showRemoved = wantRemoved && Boolean(token);
  const removedToken = showRemoved ? token : "";

  const [photos, setPhotos] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [status, setStatus] = useState("loading");
  const latestRequest = useRef(0);

  const [selectedIds, setSelectedIds] = useState(null); // null: not selecting
  const [openIndex, setOpenIndex] = useState(null); // null: no photo open
  const [changing, setChanging] = useState(false);
  const [changeFailed, setChangeFailed] = useState(false);

  const selecting = selectedIds !== null;
  const selected = selecting ? photos.filter((photo) => selectedIds.has(photo.id)) : [];

  const tooMany = selected.length > MAX_DOWNLOAD;
  const tooLarge = !tooMany && isTooLarge(selected);

  const loadPage = useCallback(
    async (from) => {
      const request = ++latestRequest.current;
      setStatus("loading");
      try {
        const page = await fetchPhotos(event, from, removedToken);
        if (request !== latestRequest.current) return;
        setPhotos((current) => (from ? [...current, ...page.photos] : page.photos));
        setCursor(page.cursor);
        setStatus("ready");
      } catch (error) {
        if (request !== latestRequest.current) return;
        setStatus("error");
        if (removedToken && error.status === 401) setToken(""); // the login expired
      }
    },
    // setToken only changes state, so it is safe to leave out.
    [event, removedToken],
  );

  useEffect(() => {
    setPhotos([]);
    setCursor(null);
    setSelectedIds(null);
    setChangeFailed(false);
    loadPage(null);
    return () => {
      latestRequest.current++;
    };
  }, [loadPage]);

  // New photos appear by themselves, but never while that would disturb someone: with
  // a photo open, while selecting, or scrolled far down. It then happens afterwards.
  const grid = useRef(null);
  const now = useRef(null);
  useEffect(() => {
    const calm = !removedToken && !selecting && openIndex === null && !changing;
    now.current = { photos, cursor, calm: calm && status !== "loading" };
  });
  useEffect(() => {
    let lastCheck = Date.now();
    let checking = false;

    const mayUpdate = () =>
      now.current.calm &&
      !document.hidden &&
      grid.current.getBoundingClientRect().top > -window.innerHeight / 2;

    async function check() {
      const due = Date.now() - lastCheck >= SECONDS_BETWEEN_CHECKS * 1000;
      if (!due || checking || !mayUpdate()) return;
      checking = true;
      const request = latestRequest.current;
      const before = now.current;
      try {
        // As many pages as are on the screen, because a late upload can belong lower down.
        let list = [];
        let next = null;
        do {
          const page = await fetchPhotos(event, next);
          list = [...list, ...page.photos];
          next = page.cursor;
        } while (next && list.length < before.photos.length);

        const untouched =
          request === latestRequest.current && now.current.photos === before.photos && mayUpdate();
        if (untouched) {
          if (!sameList(list, before.photos)) setPhotos(list);
          setCursor(next);
          setStatus("ready");
        }
      } catch {
        // No signal: the next check tries again.
      }
      lastCheck = Date.now();
      checking = false;
    }

    const timer = setInterval(check, 2000);
    return () => clearInterval(timer);
  }, [event]);

  // Opening a photo adds a history entry, so the phone's back button closes it.
  useEffect(() => {
    const onBack = () => setOpenIndex(null);
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  function openPhoto(index) {
    window.history.pushState({ photoOpen: true }, "");
    setOpenIndex(index);
  }
  const closePhoto = () => window.history.back();

  function moveTo(index) {
    setOpenIndex(index);
    if (cursor && status === "ready" && index >= photos.length - 3) loadPage(cursor);
  }

  function toggle(id) {
    const next = new Set(selectedIds);
    if (!next.delete(id)) next.add(id);
    setSelectedIds(next);
  }

  async function change(action, targets) {
    if (action === "delete" && !window.confirm(text.admin.confirmDelete(targets.length))) return;
    const ids = targets.map((photo) => photo.id);
    setChanging(true);
    setChangeFailed(false);
    try {
      await changePhotos(action, ids, token);
      const left = photos.filter((photo) => !ids.includes(photo.id));
      setPhotos(left);
      setSelectedIds(null);
      if (openIndex !== null) {
        if (left.length) setOpenIndex(Math.min(openIndex, left.length - 1));
        else closePhoto();
      }
    } catch (error) {
      if (error.status === 401) setToken("");
      setChangeFailed(true);
    } finally {
      setChanging(false);
    }
  }

  const adminButtons = (targets) => {
    if (!token) return null;
    const actions = showRemoved
      ? [
          ["restore", text.admin.restore],
          ["delete", text.admin.deleteForever],
        ]
      : [["remove", text.admin.remove]];
    return (
      <>
        {actions.map(([action, label]) => (
          <button
            key={action}
            type="button"
            disabled={changing || targets.length === 0}
            onClick={() => change(action, targets)}
          >
            {label}
          </button>
        ))}
        {changeFailed && <p role="alert">{text.admin.actionFailed}</p>}
      </>
    );
  };

  return (
    <section aria-busy={status === "loading"}>
      <div className="gallery-heading">
        <h2>{showRemoved ? text.admin.showRemoved : text.photos}</h2>
        <div className="gallery-actions">
          {token && (
            <button type="button" className="small" onClick={() => setWantRemoved(!showRemoved)}>
              {showRemoved ? text.admin.showPhotos : text.admin.showRemoved}
            </button>
          )}
          {photos.length > 0 && !selecting && (
            <button type="button" className="small" onClick={() => setSelectedIds(new Set())}>
              {text.select}
            </button>
          )}
          <button type="button" className="small" onClick={() => loadPage(null)}>
            <RefreshIcon />
            {text.refresh}
          </button>
        </div>
      </div>

      <ul className="grid" ref={grid}>
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <button
              type="button"
              className="tile"
              aria-label={(selecting ? text.photoAt : text.open)(timeTaken(photo))}
              aria-pressed={selecting ? selectedIds.has(photo.id) : undefined}
              onClick={() => (selecting ? toggle(photo.id) : openPhoto(index))}
            >
              <img src={imageUrl(photo.thumb_key)} alt="" loading="lazy" crossOrigin="anonymous" />
            </button>
          </li>
        ))}
      </ul>

      {status === "loading" && <p role="status">{text.loading}</p>}
      {status === "ready" && photos.length === 0 && (
        <p>{showRemoved ? text.admin.noneRemoved : text.empty}</p>
      )}
      {status === "ready" && cursor && (
        <button type="button" onClick={() => loadPage(cursor)}>
          {text.loadMore}
        </button>
      )}
      {status === "error" && (
        <div role="alert">
          <p>{text.loadError}</p>
          <button type="button" onClick={() => loadPage(cursor)}>
            {text.tryAgain}
          </button>
        </div>
      )}

      {selecting && (
        <div className="selection-bar">
          <p className="count" role="status">
            {text.selected(selected.length)}
          </p>
          <button
            type="button"
            className="small"
            onClick={() => setSelectedIds(new Set(photos.map((photo) => photo.id)))}
          >
            {text.selectAll}
          </button>
          <button type="button" className="small" onClick={() => setSelectedIds(null)}>
            {text.cancel}
          </button>
          <DownloadButton
            key={selected.map((photo) => photo.id).join()}
            photos={selected}
            disabled={selected.length === 0 || tooMany || tooLarge}
          />
          {adminButtons(selected)}
          {tooMany && <p>{text.downloadLimit(MAX_DOWNLOAD)}</p>}
          {tooLarge && <p>{text.downloadTooLarge}</p>}
        </div>
      )}

      {openIndex !== null && photos[openIndex] && (
        <Lightbox
          photos={photos}
          index={openIndex}
          onMove={moveTo}
          onClose={closePhoto}
          actions={(photo) => adminButtons([photo])}
        />
      )}
    </section>
  );
}
