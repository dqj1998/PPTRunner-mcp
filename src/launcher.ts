/**
 * Session discovery and process wake-up. P0 freezes the types and the
 * `NotInstalledError` boundary; the implementation lands in P2.
 *
 * Contract: docs/contract/session.schema.json and docs/contract/openapi.yaml (AD-2).
 */

export const MIN_API = 1;
export const SESSION_SCHEMA = 1;

export type SessionOrigin = "mas" | "standalone" | "dev" | "msix";

export interface Session {
  schema: typeof SESSION_SCHEMA;
  port: number;
  token: string;
  version: string;
  pid: number;
  api: number;
  origin: SessionOrigin;
  started_at: string;
  inbox?: string;
  outbox?: string;
}

export interface Health {
  ok: boolean;
  api: number;
  app: string;
  version: string;
  pid: number;
  watermark_free: boolean;
  engines: {
    tts: string;
    voices: number;
  };
}

/** Returned as tool output (`isError: false`), never thrown to the MCP client. */
export class NotInstalledError extends Error {
  override readonly name = "NotInstalledError";
}

/**
 * AD-2 priority order. `PPTR_SESSION_FILE` wins; sandboxed macOS uses the
 * container path derived from the real bundle id `app.pptrunner.desktop`.
 */
export function sessionCandidates(): string[] {
  throw new Error("P2: session discovery is not implemented yet");
}

/** Probe candidates, wake the desktop app if needed, and return a live session. */
export async function ensureDesktop(): Promise<Session> {
  throw new Error("P2: desktop wake-up is not implemented yet");
}
