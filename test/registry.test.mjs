import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const server = JSON.parse(
  readFileSync(new URL("../server.json", import.meta.url), "utf8"),
);

test("server.json matches package.json for the MCP Registry", () => {
  assert.equal(pkg.mcpName, server.name);
  assert.equal(server.name, "io.github.dqj1998/pptrunner-mcp");
  assert.equal(server.version, pkg.version);
  assert.equal(server.packages[0].identifier, pkg.name);
  assert.equal(server.packages[0].version, pkg.version);
  assert.match(server.description, /^.{1,100}$/);
});
