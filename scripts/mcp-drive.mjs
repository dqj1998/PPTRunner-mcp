#!/usr/bin/env node
// Local MCP driver used by the Windows/macOS end-to-end scripts. No cloud calls.
//
// Environment:
//   PPTR_SESSION_FILE  session.json written by the desktop app
//   DECK               absolute path to a .pptx
//   OUT                absolute output path
//   WAIT_MS            render wait budget (default 600000)
//   LANGUAGE           optional ja|zh|en for list_voices
//   OVERRIDES_JSON     optional JSON array of narration strings

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const deck = process.env.DECK;
const out = process.env.OUT;
if (!deck || !out) {
  console.error("DECK and OUT are required");
  process.exit(2);
}
const waitMs = Number(process.env.WAIT_MS || 600000);
const language = process.env.LANGUAGE;
const overrides = process.env.OVERRIDES_JSON
  ? JSON.parse(process.env.OVERRIDES_JSON)
  : undefined;

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["dist/index.js"],
  env: { ...process.env },
  stderr: "inherit",
});
const client = new Client({ name: "pptr-local-driver", version: "0" });

try {
  await client.connect(transport);

  const voices = await client.callTool(
    { name: "list_voices", arguments: language ? { language } : {} },
    undefined,
    { timeout: 20000 },
  );
  console.log("VOICES:", voices.content[0].text.split("\n")[0]);

  const extract = await client.callTool(
    { name: "extract_ppt_script", arguments: { ppt_path: deck } },
    undefined,
    { timeout: 30000 },
  );
  console.log("EXTRACT:", extract.content[0].text.split("\n")[0]);

  const render = await client.callTool(
    {
      name: "render_ppt_video",
      arguments: {
        ppt_path: deck,
        output_path: out,
        wait_ms: waitMs,
        ...(language ? { language } : {}),
        ...(overrides ? { script_overrides: overrides } : {}),
      },
    },
    undefined,
    { timeout: waitMs + 30000 },
  );
  console.log("RENDER:", render.content[0].text);
  if (render.isError) process.exitCode = 1;
} finally {
  await client.close().catch(() => undefined);
}
