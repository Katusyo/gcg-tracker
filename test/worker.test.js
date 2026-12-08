import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "../worker.js";

const pageOrigin = "https://katusyo.github.io";

test("proxies search to the Gundam catalog using the Worker secret", async () => {
  let upstreamRequest;
  const response = await handleRequest(
    new Request("https://worker.example/search?q=Gundam", {
      headers: { Origin: pageOrigin },
    }),
    { TCG_API_KEY: "test-secret" },
    async (url, options) => {
      upstreamRequest = { url: new URL(url), options };
      return Response.json({ data: [{ id: 1, name: "Gundam" }] });
    },
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), pageOrigin);
  assert.equal(upstreamRequest.url.pathname, "/v1/search");
  assert.equal(upstreamRequest.url.searchParams.get("q"), "Gundam");
  assert.equal(upstreamRequest.url.searchParams.get("game"), "gundam-card-game");
  assert.equal(upstreamRequest.options.headers["X-API-Key"], "test-secret");
  assert.deepEqual(await response.json(), { data: [{ id: 1, name: "Gundam" }] });
});

test("rejects requests from origins other than the app and local development", async () => {
  let upstreamCalled = false;
  const response = await handleRequest(
    new Request("https://worker.example/search?q=Gundam", {
      headers: { Origin: "https://attacker.example" },
    }),
    { TCG_API_KEY: "test-secret" },
    async () => {
      upstreamCalled = true;
      return Response.json({});
    },
  );

  assert.equal(response.status, 403);
  assert.equal(upstreamCalled, false);
});

test("rejects empty searches without calling the upstream API", async () => {
  let upstreamCalled = false;
  const response = await handleRequest(
    new Request("https://worker.example/search?q=%20", {
      headers: { Origin: pageOrigin },
    }),
    { TCG_API_KEY: "test-secret" },
    async () => {
      upstreamCalled = true;
      return Response.json({});
    },
  );

  assert.equal(response.status, 400);
  assert.equal(upstreamCalled, false);
});
