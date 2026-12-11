import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const schema = JSON.parse(
  readFileSync(
    new URL("../docs/contract/session.schema.json", import.meta.url),
    "utf8",
  ),
);
const fixture = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`../docs/contract/fixtures/${name}`, import.meta.url),
      "utf8",
    ),
  );

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

test("all three session fixtures satisfy session.schema.json", () => {
  for (const name of ["session-mas.json", "session-msix.json", "session-dev.json"]) {
    const data = fixture(name);
    assert.equal(validate(data), true, `${name}: ${JSON.stringify(validate.errors)}`);
  }
});

test("sandboxed fixtures carry inbox/outbox, dev does not", () => {
  assert.ok(fixture("session-mas.json").inbox);
  assert.ok(fixture("session-msix.json").outbox);
  assert.equal(fixture("session-dev.json").inbox, undefined);
  assert.equal(fixture("session-dev.json").outbox, undefined);
});

test("schema rejects an unknown schema version", () => {
  const data = { ...fixture("session-dev.json"), schema: 2 };
  assert.equal(validate(data), false);
});
