import { TIME_ZONE } from "./config.js";

// Written out here because many phones have no Afrikaans month names.
const MONTHS = {
  en: "January February March April May June July August September October November December",
  af: "Januarie Februarie Maart April Mei Junie Julie Augustus September Oktober November Desember",
};

// "15:30"
export function timeTaken(photo) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, timeStyle: "short" }).format(
    new Date(photo.taken_at),
  );
}

// "2026-12-19" becomes "19 December 2026" or "19 Desember 2026".
export function formatDate(date, language) {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[language].split(" ")[month - 1]} ${year}`;
}

// Negative once the day has passed.
export function daysUntil(date) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
}
