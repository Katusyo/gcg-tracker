const API_URL = "https://api.tcgapi.dev/v1/search";
const ALLOWED_ORIGINS = new Set([
  "https://katusyo.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

function isAllowedOrigin(origin) {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname)
    );
  } catch (error) {
    return false;
  }
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };
}

function jsonResponse(status, payload, origin) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders(origin),
  });
}

async function handleRequest(request, env, fetchImpl = fetch) {
  const origin = request.headers.get("Origin");
  if (!origin || !isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "Origin is not allowed." }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method !== "GET") {
    return jsonResponse(405, { error: "Method not allowed." }, origin);
  }

  const requestUrl = new URL(request.url);
  if (!["/", "/search"].includes(requestUrl.pathname)) {
    return jsonResponse(404, { error: "Not found." }, origin);
  }

  const query = requestUrl.searchParams.get("q")?.trim();
  if (!query) {
    return jsonResponse(400, { error: "A card name is required." }, origin);
  }
  if (query.length > 100) {
    return jsonResponse(400, { error: "Search terms must be 100 characters or fewer." }, origin);
  }
  if (!env.TCG_API_KEY?.trim()) {
    return jsonResponse(503, { error: "The TCG API key is not configured on the Worker." }, origin);
  }

  const upstreamUrl = new URL(API_URL);
  upstreamUrl.search = new URLSearchParams({
    q: query,
    game: "gundam-card-game",
  }).toString();

  try {
    const upstream = await fetchImpl(upstreamUrl, {
      headers: {
        Accept: "application/json",
        "X-API-Key": env.TCG_API_KEY.trim(),
      },
    });
    const responseHeaders = new Headers(corsHeaders(origin));
    responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") ?? "application/json; charset=utf-8");
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    return jsonResponse(502, { error: `Could not reach the TCG API: ${error.message}` }, origin);
  }
}

export default {
  fetch: (request, env) => handleRequest(request, env),
};

export { handleRequest };
