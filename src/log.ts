/**
 * stdout is reserved for JSON-RPC: every diagnostic goes to stderr.
 * `PPTR_MCP_DEBUG=1` raises verbosity without changing tool results.
 */
const debugEnabled = process.env.PPTR_MCP_DEBUG === "1";

export function warn(message: string, ...rest: unknown[]): void {
  console.error(`[pptrunner-mcp] ${message}`, ...rest);
}

export function debug(message: string, ...rest: unknown[]): void {
  if (debugEnabled) {
    console.error(`[pptrunner-mcp] ${message}`, ...rest);
  }
}

/** Tokens never reach logs; keep a stable prefix for correlating sessions. */
export function maskToken(token: string): string {
  return token.length <= 8 ? "token:***" : `token:${token.slice(0, 4)}***`;
}
