/**
 * The four MCP tools are registered here in P2. P0 only freezes the contract
 * (names, inputs and fixed result strings live in docs/contract/openapi.yaml).
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export function registerTools(_server: McpServer): void {
  // Intentionally empty until P2: no tool may exist before contract freeze + G0.
}
