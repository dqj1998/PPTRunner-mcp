import test from "node:test";
import assert from "node:assert/strict";
import { PKG } from "../dist/version.js";
import { MACOS_DOWNLOAD_URL, STORE_LINKS, WINDOWS_STORE_URL } from "../dist/links.js";

test("package identity is the published name and a 0.x version", () => {
  assert.equal(PKG.name, "@pptrunner/mcp");
  assert.match(PKG.version, /^0\.\d+\.\d+$/);
});

test("store links match the frozen P0 decision (A2)", () => {
  assert.equal(MACOS_DOWNLOAD_URL, "https://pptrunner.com/en/download.html");
  assert.equal(
    WINDOWS_STORE_URL,
    "https://apps.microsoft.com/detail/9MZ9ZPHM79WZ",
  );
  assert.deepEqual(STORE_LINKS, {
    macos: MACOS_DOWNLOAD_URL,
    windows: WINDOWS_STORE_URL,
  });
});
