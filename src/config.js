export const SITE_NAME = "Simonè & Adriaan Wedding";

export const API_URL = import.meta.env.DEV
  ? "http://localhost:8787"
  : "https://wedding-api.calitzjanco.workers.dev";

export const TIME_ZONE = "Africa/Johannesburg";
export const TIME_ZONE_OFFSET = "+02:00";

export { EVENTS } from "./events.js";
