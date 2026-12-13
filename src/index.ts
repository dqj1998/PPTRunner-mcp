#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { DIRECTIVE_GUIDE } from "./guide.js";
import { registerTools } from "./tools.js";
import { PKG } from "./version.js";

const INSTRUCTIONS = `PPTRunner renders PowerPoint decks into narrated MP4 videos entirely on this machine.
The desktop app must be installed and may be started silently by the first tool call.
If it is not installed, tools return installation guidance instead of failing.
Prefer one render at a time: the engine runs a single job and queues up to eight more.
Use check_render_status to follow a job that did not finish inside the call.

${DIRECTIVE_GUIDE}`;

const server = new McpServer(
  { name: "pptrunner", version: PKG.version },
  { instructions: INSTRUCTIONS },
);

registerTools(server);
await server.connect(new StdioServerTransport());

async function shutdown(): Promise<void> {
  await server.close().catch(() => undefined);
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
