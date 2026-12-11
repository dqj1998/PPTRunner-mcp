import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const contract = readFileSync(
  new URL("../docs/contract/openapi.yaml", import.meta.url),
  "utf8",
);

test("render request has no output_path (path responsibility is bridge-only)", () => {
  assert.equal(contract.includes("output_path"), false);
});

test("the cancel endpoint and the five-state enum are frozen", () => {
  assert.match(contract, /\/v1\/render\/\{job_id\}\/cancel:/);
  assert.match(
    contract,
    /enum: \[queued, running, completed, failed, cancelled\]/,
  );
});

test("retired error code E1104 is absent from the code enum", () => {
  assert.equal(/- E1104/.test(contract), false);
});
