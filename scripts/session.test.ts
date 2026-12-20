import { client } from "../packages/shared/client.ts";
import assert from "node:assert/strict";
let key = "",
  rotations = 0;
const real = globalThis.fetch;
try {
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith("/refresh")) {
      rotations++;
      await new Promise((r) => setTimeout(r, 5));
      return Response.json({
        id: "one",
        teacher: true,
        token: "new",
        refresh: "rotated",
      });
    }
    if (String(url).endsWith("/login"))
      return Response.json({
        id: "one",
        teacher: true,
        token: "old",
        refresh: "original",
      });
    return (init?.headers as Record<string, string>).Authorization ===
      "Bearer new"
      ? Response.json([])
      : new Response("", { status: 401 });
  };
  const api = client("http://localhost", {
    get: async () => key,
    set: async (x) => {
      key = x;
    },
  });
  await api.login({});
  await Promise.all([
    api.rooms(),
    api.call("workspace"),
    api.call("analytics/dashboard"),
  ]);
  assert.equal(rotations, 1);
  assert.equal(key, "rotated");
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(api.rooms(), /Check your connection/);
  globalThis.fetch = async () => new Response("{");
  await assert.rejects(api.rooms(), /response was interrupted/);
  globalThis.fetch = async () =>
    new Response("Cannot find route", { status: 404 });
  await assert.rejects(
    api.call("banks"),
    /missing the route for Question Banks/,
  );
  await assert.rejects(
    api.call("navigation", { compact: true }),
    /missing the route for navigation preferences/,
  );
  globalThis.fetch = async () =>
    Response.json({ error: "Bank unavailable." }, { status: 404 });
  await assert.rejects(api.call("banks"), /Bank unavailable/);
  console.log("Concurrent mobile session refresh passed");
} finally {
  globalThis.fetch = real;
}
