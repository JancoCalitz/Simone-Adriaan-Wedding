const ALLOWED_ORIGINS = new Set([
  "https://jancocalitz.github.io",
  "http://localhost:5173", // Vite dev server; remove before the wedding (PLAN.md, Phase 5)
]);
const EVENTS = new Set(["wedding", "kitchen-tea"]);

const MAX_ORIGINAL_BYTES = 40 * 1024 * 1024;
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_THUMB_BYTES = 512 * 1024;
const MAX_REQUEST_BYTES = MAX_PHOTO_BYTES + MAX_THUMB_BYTES + 16 * 1024;
const MAX_CAPTION_LENGTH = 300;
const PAGE_SIZE = 40;
// Places on the home screen, and how many photos each one takes
const HOME_SLOTS = new Map([
  ["cover", 1],
  ["story", 8],
]);
const MAX_ADMIN_BATCH = 50;
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_PATTERN = new RegExp(`^${UUID}$`);
const IMAGE_PATH = new RegExp(`^/api/img/((?:photos|originals|thumbs|home|home-thumbs)/${UUID}\\.jpg)$`);

// The admin adds these on the upload page, or by hand in the Cloudflare dashboard with any name.
const ROTATING_FOLDER = "rotating/";
const ORIGINAL_PATH = new RegExp(`^/api/original/(${UUID})$`);
const ROTATING_PATH = /^\/api\/img\/rotating\/([^/]+)$/;
const IMAGE_TYPES = new Map([
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
]);
const imageType = (key) => IMAGE_TYPES.get(key.split(".").pop().toLowerCase());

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
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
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

// Guests need no code. This only stops a script from flooding the site; the limit
// is high because all the guests on one Wi-Fi network count as one visitor.
async function limitGuestPosts(request, env) {
  const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await env.GUEST_LIMIT.limit({ key: visitor });
  if (!success) throw new HttpError(429, "too_many_requests");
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
      `SELECT id, object_key, thumb_key, original_key FROM photos WHERE hidden = 1 AND id IN (${marks})`,
    )
      .bind(...ids)
      .all();
    if (results.length) {
      // Files go first: if this fails halfway, the rows are still there to try again.
      const files = results.flatMap((row) => [row.object_key, row.thumb_key, row.original_key]);
      await env.PHOTOS.delete(files.filter(Boolean));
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

const originalKey = (id) => `originals/${id}.jpg`;

async function photoExists(id, env) {
  return Boolean(await env.DB.prepare("SELECT id FROM photos WHERE id = ?").bind(id).first());
}

// The full-size file comes first, on its own. It goes straight to storage without being
// read here, so a large file costs hardly any processing time or memory.
async function uploadOriginal(request, id, env) {
  await limitGuestPosts(request, env);
  const length = Number(request.headers.get("Content-Length"));
  if (!length) throw new HttpError(411, "length_required");
  if (length > MAX_ORIGINAL_BYTES) throw new HttpError(413, "file_too_large");
  if (await photoExists(id, env)) throw new HttpError(409, "already_uploaded");
  await env.PHOTOS.put(originalKey(id), request.body, {
    httpMetadata: { contentType: "image/jpeg" },
  });
  return json({ id }, 201);
}

// Returns the size of a stored original.
async function checkOriginal(id, env) {
  const object = await env.PHOTOS.get(originalKey(id), { range: { offset: 0, length: 3 } });
  if (!object) throw new HttpError(409, "original_missing");
  const [a, b, c] = new Uint8Array(await object.arrayBuffer());
  if (a !== 0xff || b !== 0xd8 || c !== 0xff) {
    await env.PHOTOS.delete(originalKey(id));
    throw new HttpError(415, "not_a_jpeg");
  }
  return object.size;
}

async function upload(request, env) {
  await limitGuestPosts(request, env);
  const form = await readPhotoForm(request);
  const id = form.get("id");
  const event = form.get("event");
  requireId(id);
  if (!EVENTS.has(event)) throw new HttpError(400, "bad_event");

  // The browser picks the id, so retrying after a lost response cannot create a
  // duplicate. An id that is already stored is never overwritten.
  if (await photoExists(id, env)) return json({ id });

  const originalBytes = form.get("has_original") === "1" ? await checkOriginal(id, env) : null;

  const objectKey = `photos/${id}.jpg`;
  const thumbKey = `thumbs/${id}.jpg`;
  await storePhoto(form, objectKey, thumbKey, env);

  await env.DB.prepare(
    `INSERT INTO photos (id, object_key, thumb_key, event, taken_at, width, height,
       original_key, original_bytes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      objectKey,
      thumbKey,
      event,
      readTakenAt(form.get("taken_at")),
      readDimension(form.get("width")),
      readDimension(form.get("height")),
      originalBytes && originalKey(id),
      originalBytes,
    )
    .run();

  return json({ id }, 201);
}

// Photos are read newest first in pages. A cursor is "<taken_at>_<id>" of the last
// photo on the previous page; readCursor returns [] for the first page.
function readCursor(url) {
  const cursor = url.searchParams.get("cursor");
  if (!cursor) return [];
  const [time, id] = cursor.split("_");
  if (!time || !id) throw new HttpError(400, "bad_cursor");
  return [time, id];
}

// The list asks for one row more than a page; if it is there, another page follows.
function nextCursor(rows) {
  if (rows.length <= PAGE_SIZE) return null;
  const last = rows[PAGE_SIZE - 1];
  return `${last.taken_at}_${last.id}`;
}

async function listPhotos(request, url, env) {
  const event = url.searchParams.get("event");
  if (!EVENTS.has(event)) throw new HttpError(400, "bad_event");

  const removed = url.searchParams.get("removed") === "1";
  if (removed) await requireAdmin(request, env);

  const cursor = readCursor(url);

  const { results } = await env.DB.prepare(
    `SELECT id, taken_at, width, height, object_key, thumb_key, original_key, original_bytes
     FROM photos
     WHERE event = ? AND hidden = ? ${cursor.length ? "AND (taken_at, id) < (?, ?)" : ""}
     ORDER BY taken_at DESC, id DESC LIMIT ?`,
  )
    .bind(event, removed ? 1 : 0, ...cursor, PAGE_SIZE + 1)
    .all();

  const photos = results.slice(0, PAGE_SIZE);
  return json({ photos, cursor: nextCursor(results) });
}

// The version in the address makes browsers fetch a photo again after it is replaced.
async function listRotatingPhotos(env) {
  const { objects } = await env.PHOTOS.list({ prefix: ROTATING_FOLDER });
  return objects
    .filter(({ key, size }) => size > 0 && imageType(key)) // a failed upload can be empty
    .map(({ key, etag }) => {
      const name = encodeURIComponent(key.slice(ROTATING_FOLDER.length));
      return `${ROTATING_FOLDER}${name}?v=${etag}`;
    });
}

async function listHomePhotos(env) {
  const [{ results }, rotating] = await Promise.all([
    env.DB.prepare(
      `SELECT id, slot, object_key, thumb_key, caption_en, caption_af FROM home_photos
       ORDER BY slot, position, id`,
    ).all(),
    listRotatingPhotos(env),
  ]);
  return json({ photos: results, rotating });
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

// The folder itself is the list, so these photos have no row in the database.
async function addRotatingPhoto(request, env) {
  await requireAdmin(request, env);
  const form = await readPhotoForm(request);
  const id = form.get("id");
  requireId(id);
  const photo = await readJpeg(form.get("photo"), MAX_PHOTO_BYTES);
  await env.PHOTOS.put(`${ROTATING_FOLDER}${id}.jpg`, photo, {
    httpMetadata: { contentType: "image/jpeg" },
  });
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

function rotatingKey(path) {
  const name = path.match(ROTATING_PATH)?.[1];
  if (!name) return null;
  try {
    const key = ROTATING_FOLDER + decodeURIComponent(name);
    return imageType(key) ? key : null;
  } catch {
    return null; // not a valid address
  }
}

async function image(key, env) {
  const object = await env.PHOTOS.get(key);
  if (!object) throw new HttpError(404, "not_found");
  return new Response(object.body, {
    headers: {
      "Content-Type": imageType(key),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ETag: object.httpEtag,
    },
  });
}

// Adds up one batch of at most 1000 files; the browser asks for the next one with the
// cursor, so that even many photos stay within the processing time of one request.
async function storageUsed(request, url, env) {
  await requireAdmin(request, env);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const batch = await env.PHOTOS.list({ cursor });
  const bytes = batch.objects.reduce((sum, { size }) => sum + size, 0);
  return json({ bytes, cursor: batch.truncated ? batch.cursor : null });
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
    const originalId = path.match(ORIGINAL_PATH)?.[1];
    if (originalId) return uploadOriginal(request, originalId, env);
    if (path === "/api/admin/login") return login(request, env);
    if (path === "/api/admin/photos") return changePhotos(request, env);
    if (path === "/api/admin/home/photo") return addHomePhoto(request, env);
    if (path === "/api/admin/rotating") return addRotatingPhoto(request, env);
    if (path === "/api/admin/home") return changeHomePhotos(request, env);
  }
  if (request.method === "GET") {
    if (path === "/api/photos") return listPhotos(request, url, env);
    if (path === "/api/home") return listHomePhotos(env);
    if (path === "/api/admin/storage") return storageUsed(request, url, env);
    if (path === "/api/health") return health(env);
    const key = path.match(IMAGE_PATH)?.[1] ?? rotatingKey(path);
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
