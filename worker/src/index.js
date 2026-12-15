const ALLOWED_ORIGINS = new Set([
  "https://jancocalitz.github.io",
  "http://localhost:5173", // Vite dev server; remove before the wedding (PLAN.md, Phase 5)
]);

function corsHeaders(request) {
  const headers = { Vary: "Origin" };
  const origin = request.headers.get("Origin");
  if (ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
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
  return { status: ok ? 200 : 503, body: { ok, db, photos } };
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const headers = { ...corsHeaders(request), "Cache-Control": "no-store" };

    if (request.method === "GET" && pathname === "/api/health") {
      const { status, body } = await health(env);
      return Response.json(body, { status, headers });
    }

    return Response.json({ error: "Not found" }, { status: 404, headers });
  },
};
