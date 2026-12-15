import { TIME_ZONE } from "./config.js";

// Negative once the day has passed.
export function daysUntil(date) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
  return Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
}
