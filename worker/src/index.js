const ALLOWED_ORIGINS = new Set([
  "https://jancocalitz.github.io",
  "http://localhost:5173", // Vite dev server; remove before the wedding (PLAN.md, Phase 5)
]);
const EVENTS = new Set(["wedding", "kitchen-tea"]);

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_THUMB_BYTES = 512 * 1024;
const MAX_REQUEST_BYTES = MAX_PHOTO_BYTES + MAX_THUMB_BYTES + 16 * 1024;
const MAX_NAME_LENGTH = 60;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_CAPTION_LENGTH = 300;
const PAGE_SIZE = 40;
// Places on the home screen, and how many photos each one takes
const HOME_SLOTS = new Map([
  ["cover", 5],
  ["story", 8],
  ["card-wedding", 1],
  ["card-kitchen-tea", 1],
]);
const MAX_ADMIN_BATCH = 50;
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_PATTERN = new RegExp(`^${UUID}$`);
const IMAGE_PATH = new RegExp(`^/api/img/((?:photos|thumbs|home|home-thumbs)/${UUID}\\.jpg)$`);

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function corsHeaders(request) {
  const headers = { Vary: "Origin" };
  const origin = request.headers.get("Origin");
  if (ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function preflight() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Methods": "GET, POST",
      "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Upload-Code",
      "Access-Control-Max-Age": "86400",
    },
  });
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Hashing first gives equal-length inputs, which timingSafeEqual requires.
async function codesMatch(given, expected) {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all(
    [given, expected].map((code) => crypto.subtle.digest("SHA-256", encoder.encode(code))),
  );
  return crypto.subtle.timingSafeEqual(a, b);
}

async function requireUploadCode(request, env) {
  if (!env.UPLOAD_CODE) throw new HttpError(503, "uploads_not_configured");
  // The browser percent-encodes the code, because headers cannot carry every character.
  const given = request.headers.get("X-Upload-Code") ?? "";
  if (!(await codesMatch(given, encodeURIComponent(env.UPLOAD_CODE)))) {
    throw new HttpError(401, "bad_upload_code");
  }
}

// A login token is "<expiry>.<signature>". It is signed with ADMIN_CODE
// itself, so changing the code ends every session.
async function signSession(expires, env) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.ADMIN_CODE),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(String(expires)));
  return `${expires}.${new Uint8Array(signature).toHex()}`;
}

function requireAdminConfigured(env) {
  if (!env.ADMIN_CODE) throw new HttpError(503, "admin_not_configured");
}

async function readJson(request) {
  try {
    return (await request.json()) ?? {};
  } catch {
    throw new HttpError(400, "bad_json");
  }
}

async function login(request, env) {
  requireAdminConfigured(env);
  const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await env.LOGIN_LIMIT.limit({ key: visitor });
  if (!success) throw new HttpError(429, "too_many_attempts");

  const { code } = await readJson(request);
  if (!(await codesMatch(String(code), env.ADMIN_CODE))) throw new HttpError(401, "bad_admin_code");
  return json({ token: await signSession(Date.now() + ADMIN_SESSION_MS, env) });
}

async function requireAdmin(request, env) {
  requireAdminConfigured(env);
  const token = request.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "";
  const expires = Number(token.split(".")[0]);
  if (!(expires > Date.now()) || !(await codesMatch(token, await signSession(expires, env)))) {
    throw new HttpError(401, "login_required");
  }
}

async function changePhotos(request, env) {
  await requireAdmin(request, env);
  const { action, ids } = await readJson(request);
  const validIds =
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.length <= MAX_ADMIN_BATCH &&
    ids.every((id) => typeof id === "string" && UUID_PATTERN.test(id));
  if (!validIds) throw new HttpError(400, "bad_ids");
  const marks = ids.map(() => "?").join(", ");

  if (action === "remove" || action === "restore") {
    await env.DB.prepare(`UPDATE photos SET hidden = ? WHERE id IN (${marks})`)
      .bind(action === "remove" ? 1 : 0, ...ids)
      .run();
  } else if (action === "delete") {
    // Only photos that were removed first can be deleted for good.
    const { results } = await env.DB.prepare(
      `SELECT id, object_key, thumb_key FROM photos WHERE hidden = 1 AND id IN (${marks})`,
    )
      .bind(...ids)
      .all();
    if (results.length) {
      // Files go first: if this fails halfway, the rows are still there to try again.
      await env.PHOTOS.delete(results.flatMap((row) => [row.object_key, row.thumb_key]));
      await env.DB.batch(
        results.map((row) => env.DB.prepare("DELETE FROM photos WHERE id = ?").bind(row.id)),
      );
    }
  } else {
    throw new HttpError(400, "bad_action");
  }
  return json({ ok: true });
}

async function readJpeg(value, maxBytes) {
  if (!(value instanceof File)) throw new HttpError(400, "missing_file");
  if (value.size > maxBytes) throw new HttpError(413, "file_too_large");
  const bytes = await value.arrayBuffer();
  const [a, b, c] = new Uint8Array(bytes, 0, Math.min(3, bytes.byteLength));
  if (a !== 0xff || b !== 0xd8 || c !== 0xff) throw new HttpError(415, "not_a_jpeg");
  return bytes;
}

function readTakenAt(value) {
  const now = new Date();
  const taken = new Date(value ?? "");
  return (Number.isNaN(taken.getTime()) || taken > now ? now : taken).toISOString();
}

function readDimension(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number < 20000 ? number : null;
}

function requireId(id) {
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) throw new HttpError(400, "bad_id");
}

function readText(value, maxLength) {
  return String(value ?? "")
    .trim()
    .slice(0, maxLength);
}

async function readPhotoForm(request) {
  const length = Number(request.headers.get("Content-Length"));
  if (!length) throw new HttpError(411, "length_required");
  if (length > MAX_REQUEST_BYTES) throw new HttpError(413, "file_too_large");

  try {
    return await request.formData();
  } catch {
    throw new HttpError(400, "bad_form");
  }
}

async function storePhoto(form, objectKey, thumbKey, env) {
  const photo = await readJpeg(form.get("photo"), MAX_PHOTO_BYTES);
  const thumb = await readJpeg(form.get("thumb"), MAX_THUMB_BYTES);
  const options = { httpMetadata: { contentType: "image/jpeg" } };
  await Promise.all([
    env.PHOTOS.put(objectKey, photo, options),
    env.PHOTOS.put(thumbKey, thumb, options),
  ]);
}

async function upload(request, env) {
  await requireUploadCode(request, env);
  const form = await readPhotoForm(request);
  const id = form.get("id");
  const event = form.get("event");
  const guestName = readText(form.get("guest_name"), MAX_NAME_LENGTH);
  requireId(id);
  if (!EVENTS.has(event)) throw new HttpError(400, "bad_event");
  if (!guestName) throw new HttpError(400, "missing_name");

  // The browser picks the id, so retrying after a lost response cannot create a
  // duplicate. An id that is already stored is never overwritten.
  const existing = await env.DB.prepare("SELECT id FROM photos WHERE id = ?").bind(id).first();
  if (existing) return json({ id });

  const objectKey = `photos/${id}.jpg`;
  const thumbKey = `thumbs/${id}.jpg`;
  await storePhoto(form, objectKey, thumbKey, env);

  await env.DB.prepare(
    `INSERT INTO photos (id, object_key, thumb_key, guest_name, event, taken_at, width, height)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      objectKey,
      thumbKey,
      guestName,
      event,
      readTakenAt(form.get("taken_at")),
      readDimension(form.get("width")),
      readDimension(form.get("height")),
    )
    .run();

  return json({ id }, 201);
}

// Lists are read newest first in pages. A cursor is "<time>_<id>" of the last
// row on the previous page; readCursor returns [] for the first page.
function readCursor(url) {
  const cursor = url.searchParams.get("cursor");
  if (!cursor) return [];
  const [time, id] = cursor.split("_");
  if (!time || !id) throw new HttpError(400, "bad_cursor");
  return [time, id];
}

// Lists ask for one row more than a page; if it is there, another page follows.
function nextCursor(rows, timeColumn) {
  if (rows.length <= PAGE_SIZE) return null;
  const last = rows[PAGE_SIZE - 1];
  return `${last[timeColumn]}_${last.id}`;
}

async function listPhotos(request, url, env) {
  const event = url.searchParams.get("event");
  if (!EVENTS.has(event)) throw new HttpError(400, "bad_event");

  const removed = url.searchParams.get("removed") === "1";
  if (removed) await requireAdmin(request, env);

  const cursor = readCursor(url);

  const { results } = await env.DB.prepare(
    `SELECT id, guest_name, taken_at, width, height, object_key, thumb_key FROM photos
     WHERE event = ? AND hidden = ? ${cursor.length ? "AND (taken_at, id) < (?, ?)" : ""}
     ORDER BY taken_at DESC, id DESC LIMIT ?`,
  )
    .bind(event, removed ? 1 : 0, ...cursor, PAGE_SIZE + 1)
    .all();

  const photos = results.slice(0, PAGE_SIZE);
  return json({ photos, cursor: nextCursor(results, "taken_at") });
}

async function listMessages(url, env) {
  const cursor = readCursor(url);
  const { results } = await env.DB.prepare(
    `SELECT id, guest_name, message, created_at FROM messages
     WHERE hidden = 0 ${cursor.length ? "AND (created_at, id) < (?, ?)" : ""}
     ORDER BY created_at DESC, id DESC LIMIT ?`,
  )
    .bind(...cursor, PAGE_SIZE + 1)
    .all();
  const messages = results.slice(0, PAGE_SIZE);
  return json({ messages, cursor: nextCursor(results, "created_at") });
}

async function addMessage(request, env) {
  await requireUploadCode(request, env);
  const body = await readJson(request);
  requireId(body.id);
  const guestName = readText(body.guest_name, MAX_NAME_LENGTH);
  const message = readText(body.message, MAX_MESSAGE_LENGTH);
  if (!guestName || !message) throw new HttpError(400, "missing_text");
  // A retry sends the same id, so it is ignored instead of posting twice.
  await env.DB.prepare(
    `INSERT INTO messages (id, guest_name, message, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO NOTHING`,
  )
    .bind(body.id, guestName, message, new Date().toISOString())
    .run();
  return json({ id: body.id }, 201);
}

async function changeMessage(request, env) {
  await requireAdmin(request, env);
  const { action, id } = await readJson(request);
  requireId(id);
  if (action !== "remove" && action !== "restore") throw new HttpError(400, "bad_action");
  await env.DB.prepare("UPDATE messages SET hidden = ? WHERE id = ?")
    .bind(action === "remove" ? 1 : 0, id)
    .run();
  return json({ ok: true });
}

async function listHomePhotos(env) {
  const { results } = await env.DB.prepare(
    `SELECT id, slot, object_key, thumb_key, caption_en, caption_af FROM home_photos
     ORDER BY slot, position, id`,
  ).all();
  return json({ photos: results });
}

async function addHomePhoto(request, env) {
  await requireAdmin(request, env);
  const form = await readPhotoForm(request);
  const id = form.get("id");
  const slot = form.get("slot");
  requireId(id);
  if (!HOME_SLOTS.has(slot)) throw new HttpError(400, "bad_slot");

  const { count, last } = await env.DB.prepare(
    "SELECT COUNT(*) AS count, COALESCE(MAX(position), 0) AS last FROM home_photos WHERE slot = ?",
  )
    .bind(slot)
    .first();
  if (count >= HOME_SLOTS.get(slot)) throw new HttpError(409, "slot_full");

  const objectKey = `home/${id}.jpg`;
  const thumbKey = `home-thumbs/${id}.jpg`;
  await storePhoto(form, objectKey, thumbKey, env);
  await env.DB.prepare(
    "INSERT INTO home_photos (id, slot, object_key, thumb_key, position) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(id, slot, objectKey, thumbKey, last + 1)
    .run();
  return json({ id }, 201);
}

async function changeHomePhotos(request, env) {
  await requireAdmin(request, env);
  const body = await readJson(request);

  if (body.action === "order") {
    if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > MAX_ADMIN_BATCH) {
      throw new HttpError(400, "bad_ids");
    }
    body.ids.forEach(requireId);
    const update = env.DB.prepare("UPDATE home_photos SET position = ? WHERE id = ?");
    await env.DB.batch(body.ids.map((id, index) => update.bind(index + 1, id)));
    return json({ ok: true });
  }

  requireId(body.id);
  if (body.action === "caption") {
    await env.DB.prepare("UPDATE home_photos SET caption_en = ?, caption_af = ? WHERE id = ?")
      .bind(
        readText(body.caption_en, MAX_CAPTION_LENGTH),
        readText(body.caption_af, MAX_CAPTION_LENGTH),
        body.id,
      )
      .run();
  } else if (body.action === "delete") {
    await env.PHOTOS.delete([`home/${body.id}.jpg`, `home-thumbs/${body.id}.jpg`]);
    await env.DB.prepare("DELETE FROM home_photos WHERE id = ?").bind(body.id).run();
  } else {
    throw new HttpError(400, "bad_action");
  }
  return json({ ok: true });
}

async function image(key, env) {
  const object = await env.PHOTOS.get(key);
  if (!object) throw new HttpError(404, "not_found");
  return new Response(object.body, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ETag: object.httpEtag,
    },
  });
}

async function check(name, operation) {
  try {
    await operation();
    return true;
  } catch (error) {
    console.error(`Health check failed: ${name}`, error);
    return false;
  }
}

async function health(env) {
  const [db, photos] = await Promise.all([
    check("DB", () => env.DB.prepare("SELECT id FROM photos LIMIT 1").first()),
    // A missing object returns null, so this only fails if the bucket is unreachable.
    check("PHOTOS", () => env.PHOTOS.head("health-check")),
  ]);
  const ok = db && photos;
  return json({ ok, db, photos }, ok ? 200 : 503);
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "OPTIONS") return preflight();
  if (request.method === "POST") {
    if (path === "/api/upload") return upload(request, env);
    if (path === "/api/admin/login") return login(request, env);
    if (path === "/api/messages") return addMessage(request, env);
    if (path === "/api/admin/photos") return changePhotos(request, env);
    if (path === "/api/admin/messages") return changeMessage(request, env);
    if (path === "/api/admin/home/photo") return addHomePhoto(request, env);
    if (path === "/api/admin/home") return changeHomePhotos(request, env);
  }
  if (request.method === "GET") {
    if (path === "/api/photos") return listPhotos(request, url, env);
    if (path === "/api/home") return listHomePhotos(env);
    if (path === "/api/messages") return listMessages(url, env);
    if (path === "/api/health") return health(env);
    const key = path.match(IMAGE_PATH)?.[1];
    if (key) return image(key, env);
  }
  throw new HttpError(404, "not_found");
}

export default {
  async fetch(request, env) {
    let response;
    try {
      response = await route(request, env);
    } catch (error) {
      if (error instanceof HttpError) {
        response = json({ error: error.message }, error.status);
      } else {
        console.error("Unexpected error", error);
        response = json({ error: "server_error" }, 500);
      }
    }
    for (const [name, value] of Object.entries(corsHeaders(request))) {
      response.headers.set(name, value);
    }
    return response;
  },
};
