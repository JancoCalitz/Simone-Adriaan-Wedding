export const SITE_NAME = "Simonè & Adriaan Wedding";

export const API_URL = import.meta.env.DEV
  ? "http://localhost:8787"
  : "https://wedding-api.calitzjanco.workers.dev";

export const TIME_ZONE = "Africa/Johannesburg";
export const TIME_ZONE_OFFSET = "+02:00";

// One tab per event. The ids must match EVENTS in worker/src/index.js;
// the visible text for each is in i18n.js.
export const EVENTS = [
  { id: "wedding", date: "2026-12-18" },
  { id: "kitchen-tea", date: "2026-12-13" },
];
