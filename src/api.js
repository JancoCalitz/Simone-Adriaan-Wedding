import { API_URL } from "./config.js";

const UPLOAD_TIMEOUT_MS = 120_000;
const ORIGINAL_TIMEOUT_MS = 600_000; // full-size files take long on a weak signal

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

// All files together, in bytes
export async function fetchStorageUsed(token) {
  let total = 0;
  let cursor = null;
  do {
    const query = cursor ? `?${new URLSearchParams({ cursor })}` : "";
    const response = await request(`/api/admin/storage${query}`, { headers: bearer(token) });
    const batch = await response.json();
    total += batch.bytes;
    cursor = batch.cursor;
  } while (cursor);
  return total;
}

async function postBody(path, body, headers, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    await request(path, { method: "POST", headers, body, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function postPhoto(path, prepared, fields, headers) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  form.set("photo", prepared.photo, "photo.jpg");
  form.set("thumb", prepared.thumb, "thumb.jpg");
  await postBody(path, form, headers, UPLOAD_TIMEOUT_MS);
}

// Originals that arrived, so that trying a photo again does not send its large file twice.
const sentOriginals = new Set();

export async function uploadPhoto({ id, prepared, original, event }) {
  if (original && !sentOriginals.has(id)) {
    const headers = { "Content-Type": "image/jpeg" };
    await postBody(`/api/original/${id}`, original, headers, ORIGINAL_TIMEOUT_MS);
    sentOriginals.add(id);
  }
  const { takenAt, width, height } = prepared;
  const fields = { id, event, taken_at: takenAt, width, height, has_original: original ? 1 : 0 };
  await postPhoto("/api/upload", prepared, fields);
}

export async function fetchHome() {
  return (await request("/api/home")).json();
}

export function uploadHomePhoto({ id, slot, prepared, token }) {
  return postPhoto("/api/admin/home/photo", prepared, { id, slot }, bearer(token));
}

// For the rotating photo blocks on the home page
export function uploadRotatingPhoto({ id, prepared, token }) {
  return postPhoto("/api/admin/rotating", prepared, { id }, bearer(token));
}

// { action: "order", ids }, { action: "delete", id } or { action: "caption", id, caption_en, caption_af }
export function changeHome(change, token) {
  return postJson("/api/admin/home", change, bearer(token));
}
