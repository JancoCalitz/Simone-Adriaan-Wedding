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

async function postPhoto(path, prepared, fields, headers) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  form.set("photo", prepared.photo, "photo.jpg");
  form.set("thumb", prepared.thumb, "thumb.jpg");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    await request(path, { method: "POST", headers, body: form, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const guestCode = (code) => ({ "X-Upload-Code": encodeURIComponent(code) });

function explainBadCode(error) {
  throw error.status === 401 ? new BadCodeError() : error;
}

export function uploadPhoto({ id, prepared, guestName, event, code }) {
  const { takenAt, width, height } = prepared;
  const fields = { id, event, guest_name: guestName, taken_at: takenAt, width, height };
  return postPhoto("/api/upload", prepared, fields, guestCode(code)).catch(explainBadCode);
}

export async function fetchMessages(cursor) {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : "";
  return (await request(`/api/messages${query}`)).json();
}

export function sendMessage(message, code) {
  return postJson("/api/messages", message, guestCode(code)).catch(explainBadCode);
}

export function changeMessage(change, token) {
  return postJson("/api/admin/messages", change, bearer(token));
}

export async function fetchHome() {
  return (await request("/api/home")).json();
}

export function uploadHomePhoto({ id, slot, prepared, token }) {
  return postPhoto("/api/admin/home/photo", prepared, { id, slot }, bearer(token));
}

// { action: "order", ids }, { action: "delete", id } or { action: "caption", id, caption_en, caption_af }
export function changeHome(change, token) {
  return postJson("/api/admin/home", change, bearer(token));
}
