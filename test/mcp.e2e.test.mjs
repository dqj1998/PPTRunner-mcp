import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import { ROOT, makeDeck, sleep, startFake } from "./helpers.mjs";

test("the published MCP server exposes four tools and completes a render end to end", async () => {
  const fake = await startFake({ renderMs: 300 });
  const deck = await makeDeck(fake.dir);
  const output = join(fake.dir, "rendered.mp4");
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(ROOT, "dist/index.js")],
    env: { ...process.env, PPTR_SESSION_FILE: fake.session },
    stderr: "pipe",
  });
  const client = new Client({ name: "pptr-test", version: "0.0.0" });

  try {
    await client.connect(transport);
    const instructions = client.getInstructions() ?? "";
    assert.match(instructions, /\[say:/, "the directive guide ships with the server instructions");
    assert.match(instructions, /\[pause:/);
    assert.match(instructions, /\[\/focus\]/, "the guide documents the optional focus closing marker");
    assert.match(instructions, /extract_ppt_script/);

    const tools = await client.listTools();
    assert.deepEqual(
      tools.tools.map((tool) => tool.name).sort(),
      ["check_render_status", "extract_ppt_script", "list_voices", "render_ppt_video"],
    );

    const voices = await client.callTool({ name: "list_voices", arguments: { language: "en" } }, undefined, {
      timeout: 10_000,
    });
    assert.match(voices.content[0].text, /kokoro:af_heart/);

    const extracted = await client.callTool(
      { name: "extract_ppt_script", arguments: { ppt_path: deck } },
      undefined,
      { timeout: 10_000 },
    );
    assert.match(extracted.content[0].text, /Deck: 3 slides/);
    assert.match(extracted.content[0].text, /directive targets/);
    assert.match(extracted.content[0].text, /```json/);
    assert.match(extracted.content[0].text, /"alias": "el_chart1"/);
    assert.doesNotMatch(extracted.content[0].text, /Engine differs from the guide/);

    const rendered = await client.callTool(
      {
        name: "render_ppt_video",
        arguments: { ppt_path: deck, output_path: output, wait_ms: 5_000 },
      },
      undefined,
      { timeout: 15_000 },
    );
    assert.match(rendered.content[0].text, /Video successfully rendered to:/);
    assert.match(rendered.content[0].text, /PPT Runner|PPTRunner Free Tier/);
    assert.equal(await readFile(output, "utf8"), "fake mp4 bytes");

    const withDirectives = await client.callTool(
      {
        name: "render_ppt_video",
        arguments: {
          ppt_path: deck,
          output_path: join(fake.dir, "directives.mp4"),
          wait_ms: 5_000,
          script_overrides: [
            "Revenue [focus: chart_1] grew, [pause: 0.4s] and DX [say: ディーエックス] shipped.",
            "This target does not exist: [focus: chart_9].",
            "Closing line.",
          ],
        },
      },
      undefined,
      { timeout: 15_000 },
    );
    assert.match(withDirectives.content[0].text, /^Video successfully rendered to:/);
    assert.match(withDirectives.content[0].text, /Warnings:\n- slide 2: STORY006/);

    const queued = await client.callTool(
      {
        name: "render_ppt_video",
        arguments: { ppt_path: deck, output_path: join(fake.dir, "async.mp4"), wait_ms: 0 },
      },
      undefined,
      { timeout: 15_000 },
    );
    const jobId = queued.content[0].text.match(/job_id: ([\w-]+)/)?.[1];
    assert.ok(jobId, queued.content[0].text);
    let terminal;
    for (let index = 0; index < 50; index += 1) {
      terminal = await client.callTool(
        { name: "check_render_status", arguments: { job_id: jobId } },
        undefined,
        { timeout: 10_000 },
      );
      if (/Video successfully rendered to:/.test(terminal.content[0].text)) break;
      await sleep(100);
    }
    assert.match(terminal.content[0].text, /Video successfully rendered to:/);
    assert.equal(await readFile(join(fake.dir, "async.mp4"), "utf8"), "fake mp4 bytes");
  } finally {
    await client.close().catch(() => undefined);
    await fake.stop();
  }
});
