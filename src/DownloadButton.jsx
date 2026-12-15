import { useState } from "react";
import { fetchFiles, saveFiles } from "./download.js";
import { useText } from "./i18n.js";

export default function DownloadButton({ photos, disabled }) {
  const text = useText();
  const [state, setState] = useState({ step: "idle" });

  async function start() {
    setState({ step: "preparing", done: 0 });
    try {
      const files = await fetchFiles(photos, (done) => setState({ step: "preparing", done }));
      const result = await saveFiles(files);
      setState(result === "needs-tap" ? { step: "ready", files } : { step: "idle" });
    } catch {
      setState({ step: "failed" });
    }
  }

  async function saveNow() {
    try {
      await saveFiles(state.files, { afterTap: true });
      setState({ step: "idle" });
    } catch {
      setState({ step: "failed" });
    }
  }

  const label = {
    idle: text.download,
    preparing: text.preparing(state.done, photos.length),
    ready: text.savePhotos,
    failed: text.downloadFailed,
  }[state.step];

  return (
    <button
      type="button"
      disabled={disabled || state.step === "preparing"}
      onClick={state.step === "ready" ? saveNow : start}
    >
      {label}
    </button>
  );
}
