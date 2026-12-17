import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  CATALOG_SCHEMA_VERSION,
  DIRECTIVE_GUIDE,
  GUIDE_CLOSES,
  GUIDE_FOCUS_EFFECTS,
  GUIDE_HIDE_EFFECTS,
  GUIDE_REVEAL_EFFECTS,
  GUIDE_TAGS,
  GUIDE_TRANSITIONS,
} from "../dist/guide.js";

const fixture = JSON.parse(
  readFileSync(new URL("../docs/contract/directives.json", import.meta.url), "utf8"),
);
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

const names = (list) => list.map((item) => item.name ?? item);

test("the generated guide names every tag, effect and transition in the fixture", () => {
  assert.equal(CATALOG_SCHEMA_VERSION, fixture.schema_version);
  assert.deepEqual([...GUIDE_TAGS], names(fixture.tags));
  assert.deepEqual([...GUIDE_FOCUS_EFFECTS], names(fixture.focus_effects));
  assert.deepEqual([...GUIDE_TRANSITIONS], names(fixture.transitions));
  assert.deepEqual(
    [...GUIDE_REVEAL_EFFECTS],
    fixture.element_effects.filter((effect) => effect.role !== "exit").map((effect) => effect.name),
  );
  assert.deepEqual(
    [...GUIDE_HIDE_EFFECTS],
    fixture.element_effects.filter((effect) => effect.role === "exit").map((effect) => effect.name),
  );
  assert.deepEqual(
    [...GUIDE_CLOSES],
    fixture.tags.filter((tag) => tag.close).map((tag) => tag.close),
  );

  for (const tag of fixture.tags) {
    assert.ok(DIRECTIVE_GUIDE.includes(`[${tag.name}`), `guide is missing [${tag.name}]`);
  }
  assert.ok(DIRECTIVE_GUIDE.includes("[/focus]"), "guide is missing the optional focus closing marker");
  for (const effect of [...GUIDE_FOCUS_EFFECTS, ...GUIDE_REVEAL_EFFECTS, ...GUIDE_HIDE_EFFECTS, ...GUIDE_TRANSITIONS]) {
    assert.ok(DIRECTIVE_GUIDE.includes(effect), `guide is missing ${effect}`);
  }
});

test("the guide states the ranges the engine enforces", () => {
  const { pause_ms: pause, speed, transition_ms: transition } = fixture.limits;
  assert.ok(DIRECTIVE_GUIDE.includes(`${pause[0]}-${pause[1]} ms`), DIRECTIVE_GUIDE);
  assert.ok(DIRECTIVE_GUIDE.includes(`${speed[0]}-${speed[1]}`), DIRECTIVE_GUIDE);
  assert.ok(DIRECTIVE_GUIDE.includes(`${transition[0]}-${transition[1]} ms`), DIRECTIVE_GUIDE);
  assert.ok(DIRECTIVE_GUIDE.includes(`default ${fixture.limits.default_transition_ms}`), DIRECTIVE_GUIDE);
});

test("the README table lists every tag the guide knows", () => {
  const table = readme.slice(readme.indexOf("<!-- directives:begin -->"), readme.indexOf("<!-- directives:end -->"));
  for (const tag of fixture.tags) {
    assert.ok(table.includes(`[${tag.name}`), `README table is missing [${tag.name}]`);
  }
  for (const effect of [...GUIDE_FOCUS_EFFECTS, ...GUIDE_TRANSITIONS]) {
    assert.ok(table.includes(effect), `README table is missing ${effect}`);
  }
});

test("the engine-vs-guide note names both drift directions", async () => {
  const { catalogNotes } = await import("../dist/tools.js");
  assert.equal(catalogNotes(undefined), "", "an engine without a catalog says nothing");
  assert.equal(catalogNotes(fixture), "", "the fixture and the guide are the same data");

  const mixed = {
    schema_version: "1.0",
    focus_effects: ["zoom", "sparkle"],
    element_effects: [
      { name: "explode", role: "exit" },
      { name: "fade", role: "entrance" },
    ],
    transitions: [{ name: "fade_cross" }],
    tags: [{ name: "focus" }, { name: "shout" }],
  };
  const note = catalogNotes(mixed);
  assert.match(note, /also accepts sparkle/, note);
  assert.match(note, /also accepts shout/, note);
  assert.match(note, /does not accept .*callout/, note);
  assert.match(note, /does not accept .*morph/, note);

  const older = {
    ...fixture,
    tags: fixture.tags.map((tag) => {
      if (tag.name !== "focus") return tag;
      const { close, ...withoutClose } = tag;
      return withoutClose;
    }),
  };
  const olderNote = catalogNotes(older);
  assert.match(olderNote, /does not accept \[\/focus\]/, "an older engine without the paired marker is reported");
  assert.doesNotMatch(olderNote, /\[focus\] -/, olderNote);

  const future = { ...fixture, schema_version: "9.9" };
  assert.match(catalogNotes(future), /schema 9\.9/, "a newer catalog shape is reported");
});
