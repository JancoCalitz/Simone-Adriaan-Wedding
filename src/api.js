import { API_URL } from "./config.js";

const UPLOAD_TIMEOUT_MS = 120_000;

export class BadCodeError extends Error {}

export class ApiError extends Error {
  constructor(status) {
    super(`Request failed: ${status}`);
    this.status = status;
  }
}

async function request(path, options) {
  const response = await fetch(`${API_URL}${path}`, options);
  if (!response.ok) throw new ApiError(response.status);
  return response;
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

function postJson(path, body, headers) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

export const imageUrl = (key) => `${API_URL}/api/img/${key}`;

// Pass removedToken (an admin token) to list the removed photos instead.
export async function fetchPhotos(event, cursor, removedToken) {
  const query = new URLSearchParams({ event });
  if (cursor) query.set("cursor", cursor);
  if (removedToken) query.set("removed", "1");
  const options = removedToken ? { headers: bearer(removedToken) } : undefined;
  return (await request(`/api/photos?${query}`, options)).json();
}

export async function fetchImage(key) {
  return (await request(`/api/img/${key}`)).blob();
}

export async function logIn(code) {
  const response = await postJson("/api/admin/login", { code });
  return (await response.json()).token;
}

const ADMIN_BATCH = 50; // MAX_ADMIN_BATCH in the Worker

// action is "remove", "restore" or "delete"
export async function changePhotos(action, ids, token) {
  for (let start = 0; start < ids.length; start += ADMIN_BATCH) {
    const batch = ids.slice(start, start + ADMIN_BATCH);
    await postJson("/api/admin/photos", { action, ids: batch }, bearer(token));
  }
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
