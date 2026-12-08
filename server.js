import { access, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.join(root, "dist");
const port = Number(process.env.PORT ?? 3000);
const apiUrl = "https://api.tcgapi.dev/v1/search";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function respond(response, status, body, contentType = "application/json; charset=utf-8") {
  response.writeHead(status, {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function handleSearch(request, response, requestUrl) {
  if (request.method !== "GET") {
    respond(response, 405, JSON.stringify({ error: "Method not allowed." }), "application/json; charset=utf-8");
    return;
  }

  const query = requestUrl.searchParams.get("q")?.trim();
  if (!query) {
    respond(response, 400, JSON.stringify({ error: "A card name is required." }), "application/json; charset=utf-8");
    return;
  }

  const apiKey = request.headers["x-api-key"];
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    respond(response, 401, JSON.stringify({ error: "An API key is required." }), "application/json; charset=utf-8");
    return;
  }

  const upstreamUrl = new URL(apiUrl);
  upstreamUrl.search = new URLSearchParams({ q: query, game: "gundam-card-game" }).toString();
  const upstream = await fetch(upstreamUrl, {
    headers: {
      Accept: "application/json",
      "X-API-Key": apiKey.trim(),
    },
  });

  response.writeHead(upstream.status, {
    "Content-Type": upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  response.end(Buffer.from(await upstream.arrayBuffer()));
}

async function serveStatic(request, response, pathname) {
  if (!["GET", "HEAD"].includes(request.method)) {
    respond(response, 405, "Method not allowed.", "text/plain; charset=utf-8");
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch (error) {
    respond(response, 400, "Invalid path.", "text/plain; charset=utf-8");
    return;
  }
  const requestedPath = decodedPath === "/" ? "/index.html" : decodedPath;
  const filePath = path.resolve(distPath, `.${requestedPath}`);
  if (!filePath.startsWith(`${distPath}${path.sep}`)) {
    respond(response, 403, "Forbidden.", "text/plain; charset=utf-8");
    return;
  }

  try {
    await access(filePath);
    const body = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      respond(response, 404, "Not found.", "text/plain; charset=utf-8");
      return;
    }
    console.error("Could not serve app file:", error.message);
    respond(response, 500, "Could not serve the app.", "text/plain; charset=utf-8");
  }
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
  if (requestUrl.pathname === "/api/search") {
    try {
      await handleSearch(request, response, requestUrl);
    } catch (error) {
      console.error("Card API request failed:", error.message);
      respond(response, 502, JSON.stringify({ error: "Could not reach the card API." }));
    }
    return;
  }
  await serveStatic(request, response, requestUrl.pathname);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Gundam Deck Lab is available at http://127.0.0.1:${port}`);
});
