import { API_URL } from "./config.js";

const UPLOAD_TIMEOUT_MS = 120_000;

export class BadCodeError extends Error {}

export const imageUrl = (key) => `${API_URL}/api/img/${key}`;

export async function fetchPhotos(event, cursor) {
  const query = new URLSearchParams({ event });
  if (cursor) query.set("cursor", cursor);
  const response = await fetch(`${API_URL}/api/photos?${query}`);
  if (!response.ok) throw new Error(`List failed: ${response.status}`);
  return response.json();
}

export async function uploadPhoto({ id, prepared, guestName, event, code }) {
  const form = new FormData();
  form.set("id", id);
  form.set("event", event);
  form.set("guest_name", guestName);
  form.set("taken_at", prepared.takenAt);
  form.set("width", prepared.width);
  form.set("height", prepared.height);
  form.set("photo", prepared.photo, "photo.jpg");
  form.set("thumb", prepared.thumb, "thumb.jpg");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}/api/upload`, {
      method: "POST",
      headers: { "X-Upload-Code": encodeURIComponent(code) },
      body: form,
      signal: controller.signal,
    });
    if (response.status === 401) throw new BadCodeError();
    if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
  } finally {
    clearTimeout(timer);
  }
}
