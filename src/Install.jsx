import { useEffect, useRef, useState } from "react";
import { useText } from "./i18n.js";
import { InstallIcon } from "./icons.jsx";
import { isAppleMobile } from "./platform.js";

// Chrome and Edge announce once, often before React has started, that the site
// can be installed. Keep that event, because it is what opens their install window.
let installEvent = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // use our own button instead of the browser's banner
  installEvent = e;
  window.dispatchEvent(new Event("can-install"));
});

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export default function Install() {
  const text = useText();
  const help = useRef(null);
  const [canInstall, setCanInstall] = useState(Boolean(installEvent));

  useEffect(() => {
    const update = () => setCanInstall(Boolean(installEvent));
    const onInstalled = () => {
      installEvent = null;
      update();
    };
    update();
    window.addEventListener("can-install", update);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("can-install", update);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) {
      help.current.showModal();
      return;
    }
    const event = installEvent;
    installEvent = null; // the browser allows each event to be used once
    await event.prompt();
    setCanInstall(false);
  }

  if (isInstalled() || !(canInstall || isAppleMobile())) return null;
  return (
    <>
      <button type="button" className="small" onClick={install}>
        <InstallIcon />
        {text.install.button}
      </button>
      <dialog ref={help} className="login" aria-labelledby="install-title">
        <h2 id="install-title">{text.install.title}</h2>
        <ol>
          {text.install.appleSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="login-buttons">
          <button type="button" onClick={() => help.current.close()}>
            {text.close}
          </button>
        </div>
      </dialog>
    </>
  );
}
