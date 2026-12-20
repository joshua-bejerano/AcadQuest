import assert from "node:assert/strict";
import { apiUrl } from "../apps/mobile/api-url.ts";
for (const platform of ["ios", "android"]) {
  assert.equal(
    apiUrl(undefined, "192.168.1.2:8081", platform),
    "http://192.168.1.2:4000",
  );
  assert.equal(
    apiUrl(undefined, "exp://10.0.0.8:8081", platform),
    "http://10.0.0.8:4000",
  );
  assert.equal(
    apiUrl("https://api.example.org/", "192.168.1.2:8081", platform),
    "https://api.example.org",
  );
  assert.equal(
    apiUrl("https://classes.example.org/", undefined, platform, false),
    "https://classes.example.org",
  );
  for (const url of [
    undefined,
    "http://localhost:4000",
    "https://example.org/api/v1",
  ])
    assert.throws(
      () => apiUrl(url, undefined, platform, false),
      /EXPO_PUBLIC_API_URL/,
    );
}
assert.equal(
  apiUrl(undefined, "127.0.0.1:8081", "android"),
  "http://10.0.2.2:4000",
);
assert.equal(apiUrl(undefined, undefined, "ios"), "http://127.0.0.1:4000");
