import { useEffect, useRef } from "react";
import { useText } from "./i18n.js";

const SECONDS_BEFORE_PHOTOS = 4;

// Shown once every photo is uploaded; goes to the page with the photos by itself.
export default function UploadDone({ count, page, onAddMore }) {
  const text = useText();
  const dialog = useRef(null);

  // replace: the back button should not return to a finished upload.
  const showPhotos = () => window.location.replace(`#/${page}`);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    const timer = setTimeout(showPhotos, SECONDS_BEFORE_PHOTOS * 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <dialog ref={dialog} className="login done" aria-labelledby="done-title" onClose={onAddMore}>
      <svg className="done-tick" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="24" />
        <path d="M14 25l7 7 13-15" />
      </svg>
      <h2 id="done-title">{text.uploaded.title(count)}</h2>
      <p>{text.uploaded.next}</p>
      <button type="button" onClick={showPhotos}>
        {text.home.seePhotos}
      </button>
      <button type="button" className="small" onClick={() => dialog.current.close()}>
        {text.uploaded.addMore}
      </button>
    </dialog>
  );
}
