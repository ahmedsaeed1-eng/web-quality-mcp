import test from "node:test";
import assert from "node:assert/strict";
import { localUrl, allowRequest } from "../dist/policy.js";

test("accepts literal loopback HTTP(S) and rejects outside or credentialed URLs", () => {
  for (const url of ["http://localhost:3000/", "http://127.0.0.1:8080/", "https://[::1]:8443/"])
    assert.equal(localUrl(url).href, url);
  for (const url of ["https://example.com/", "file:///tmp/x", "http://localhost.example.com/", "http://user:pass@localhost/", "http://192.168.1.1/"])
    assert.throws(() => localUrl(url));
  // Written loopback forms are intentionally narrow and controls are rejected.
  for (const url of ["http://127.1/","http://localhost./","http://local\nhost/"," http://localhost/"])
    assert.throws(() => localUrl(url));
});
test("allows only same-origin read requests", () => {
  const origin = "http://127.0.0.1:3000";
  assert.equal(allowRequest(origin + "/style.css", "GET", origin), true);
  assert.equal(allowRequest(origin + "/style.css", "HEAD", origin), true);
  assert.equal(allowRequest(origin + "/form", "POST", origin), false);
  assert.equal(allowRequest("http://127.0.0.1:4000/", "GET", origin), false);
  assert.equal(allowRequest("https://example.com", "GET", origin), false);
});
