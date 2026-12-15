import { useEffect, useState } from "react";
import { AdminContext, AdminControl } from "./Admin.jsx";
import { EVENTS, SITE_NAME } from "./config.js";
import { daysUntil } from "./dates.js";
import Gallery from "./Gallery.jsx";
import Home from "./Home.jsx";
import { LANGUAGES, TEXT, TextContext, useText } from "./i18n.js";
import { load, save } from "./storage.js";
import Upload from "./Upload.jsx";

// Pages live after the "#" because GitHub Pages only serves one HTML file:
//   #/   #/wedding   #/kitchen-tea   #/upload?event=wedding&code=...
function readRoute() {
  const [path, query] = window.location.hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  const code = params.get("code");
  if (code) {
    // Remember the code from the QR link, then take it out of the address bar.
    save("code", code);
    params.delete("code");
    window.history.replaceState(null, "", `#/${path}?${params}`);
  }
  const isUpload = path === "upload";
  const requested = isUpload ? params.get("event") : path;
  const event = EVENTS.find(({ id }) => id === requested);
  if (isUpload) return { page: "upload", event: event ?? EVENTS[0] };
  return event ? { page: "event", event } : { page: "home" };
}

function initialLanguage() {
  const saved = load("language");
  if (LANGUAGES.includes(saved)) return saved;
  return navigator.language?.startsWith("af") ? "af" : "en";
}

function EventPage({ event }) {
  const text = useText();
  const { title, date, welcome } = text.events[event.id];
  const days = daysUntil(event.date);
  return (
    <main>
      <div className="hero">
        <h1>{title}</h1>
        <p className="date">{date}</p>
        {days > 0 && <p className="countdown">{text.countdown(days)}</p>}
        {days === 0 && <p className="countdown">{text.today}</p>}
        <p>{welcome}</p>
        <a className="button" href={`#/upload?event=${event.id}`}>
          {text.addPhotos}
        </a>
      </div>
      <Gallery key={event.id} event={event.id} />
    </main>
  );
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [language, setLanguage] = useState(initialLanguage);
  const [adminToken, setAdminToken] = useState(() => load("adminToken"));
  const text = TEXT[language];

  useEffect(() => {
    const onChange = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function chooseLanguage(code) {
    save("language", code);
    setLanguage(code);
  }

  function changeAdminToken(token) {
    save("adminToken", token);
    setAdminToken(token);
  }

  return (
    <TextContext.Provider value={text}>
      <AdminContext.Provider value={{ token: adminToken, setToken: changeAdminToken }}>
        <header>
          <div className="top-row">
            <a className="site-name" href="#/">
              {SITE_NAME}
            </a>
            <div className="languages">
              {LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className="quiet"
                  lang={code}
                  aria-label={code === "af" ? "Afrikaans" : "English"}
                  aria-pressed={language === code}
                  onClick={() => chooseLanguage(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <nav>
            <a href="#/" aria-current={route.page === "home" ? "page" : undefined}>
              {text.home.tab}
            </a>
            {EVENTS.map(({ id }) => (
              <a
                key={id}
                href={`#/${id}`}
                aria-current={route.page === "event" && route.event.id === id ? "page" : undefined}
              >
                {text.events[id].tab}
              </a>
            ))}
          </nav>
        </header>
        {route.page === "home" && <Home />}
        {route.page === "event" && <EventPage event={route.event} />}
        {route.page === "upload" && <Upload key={route.event.id} initialEvent={route.event.id} />}
        <footer>
          <AdminControl />
        </footer>
      </AdminContext.Provider>
    </TextContext.Provider>
  );
}
