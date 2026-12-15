import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPhotos, imageUrl } from "./api.js";
import { useText } from "./i18n.js";

export default function Gallery({ event }) {
  const text = useText();
  const [photos, setPhotos] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [status, setStatus] = useState("loading");
  const latestRequest = useRef(0);

  const loadPage = useCallback(
    async (from) => {
      const request = ++latestRequest.current;
      setStatus("loading");
      try {
        const page = await fetchPhotos(event, from);
        if (request !== latestRequest.current) return;
        setPhotos((current) => (from ? [...current, ...page.photos] : page.photos));
        setCursor(page.cursor);
        setStatus("ready");
      } catch {
        if (request === latestRequest.current) setStatus("error");
      }
    },
    [event],
  );

  useEffect(() => {
    loadPage(null);
    return () => {
      latestRequest.current++;
    };
  }, [loadPage]);

  return (
    <section aria-busy={status === "loading"}>
      <div className="gallery-heading">
        <h2>{text.photos}</h2>
        <button type="button" className="quiet" onClick={() => loadPage(null)}>
          {text.refresh}
        </button>
      </div>

      <ul className="grid">
        {photos.map((photo) => (
          <li key={photo.id}>
            <a href={imageUrl(photo.object_key)} target="_blank" rel="noreferrer">
              <img
                src={imageUrl(photo.thumb_key)}
                alt={text.photoBy(photo.guest_name)}
                loading="lazy"
              />
            </a>
            <span className="caption">{photo.guest_name}</span>
          </li>
        ))}
      </ul>

      {status === "loading" && <p role="status">{text.loading}</p>}
      {status === "ready" && photos.length === 0 && <p>{text.empty}</p>}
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
    </section>
  );
}
