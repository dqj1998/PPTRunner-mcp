/**
 * Session discovery and process wake-up (AD-2, AD-4).
 *
 * Contract: docs/contract/session.schema.json and ADR-0016.
 */

import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { readFile, stat } from "node:fs/promises";

import { debug, maskToken, warn } from "./log.js";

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

const WAKE_BUDGET_MS = 8_000;
// Windows builds re-verify the license inside /v1/health (measured 1.5-1.7 s here), so 800 ms made
// every probe fail and every tool report "not installed". Keep the probe tolerant; a dead app still
// fails fast through ECONNREFUSED rather than through this timeout.
const HEALTH_TIMEOUT_MS = 8_000;
const POLL_INTERVAL_MS = 500;
const SESSION_MAX_AGE_MS = 30_000;

let cached: { path: string; session: Session; checkedAt: number } | null = null;
let waking: Promise<Session> | null = null;

/** AD-2 priority order. `PPTR_SESSION_FILE` wins; the MAS path uses the real bundle id. */
export function sessionCandidates(): string[] {
  const home = homedir();
  const list: string[] = [];
  if (process.env.PPTR_SESSION_FILE) {
    list.push(process.env.PPTR_SESSION_FILE);
  }
  list.push(
    join(
      home,
      "Library/Containers/app.pptrunner.desktop/Data/Library/Application Support/app.pptrunner.desktop/session.json",
    ),
    join(home, "Library/Application Support/app.pptrunner.desktop/session.json"),
    join(home, "Library/Application Support/PPTRunner/session.json"),
    join(home, ".pptrunner/session.json"),
  );
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA;
    const roaming = process.env.APPDATA;
    if (local) {
      list.push(join(local, "app.pptrunner.desktop", "session.json"));
      list.push(join(local, "PPTRunner", "session.json"));
    }
    if (roaming) {
      list.push(join(roaming, "app.pptrunner.desktop", "session.json"));
      list.push(join(roaming, "PPTRunner", "session.json"));
    }
  }
  return [...new Set(list)];
}

export function resetSessionCache(): void {
  cached = null;
  waking = null;
}

export async function readSession(file: string): Promise<Session | null> {
  try {
    const raw = await readFile(file, "utf8");
    const value = JSON.parse(raw) as Session;
    if (
      value.schema !== SESSION_SCHEMA ||
      !Number.isInteger(value.port) ||
      value.port < 1 ||
      value.port > 65535 ||
      !/^[0-9a-f]{64}$/.test(value.token) ||
      value.api !== MIN_API ||
      typeof value.origin !== "string"
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

export async function health(session: Session, timeoutMs = HEALTH_TIMEOUT_MS): Promise<Health | null> {
  try {
    const response = await fetch(`http://127.0.0.1:${session.port}/v1/health`, {
      headers: { Authorization: `Bearer ${session.token}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return null;
    return (await response.json()) as Health;
  } catch {
    return null;
  }
}

/** Probe every candidate; returns the first file that parses and answers `/v1/health`. */
export async function probe(): Promise<Session | null> {
  for (const file of sessionCandidates()) {
    const session = await readSession(file);
    if (!session) continue;
    const live = await health(session);
    if (!live) continue;
    debug(`session ${file} ${maskToken(session.token)} api=${live.api}`);
    cached = { path: file, session, checkedAt: Date.now() };
    return session;
  }
  return null;
}

/**
 * Probe, wake the desktop if needed, and return a live session.
 * Concurrent callers share one wake attempt.
 */
export async function ensureDesktop(): Promise<Session> {
  if (cached && Date.now() - cached.checkedAt < SESSION_MAX_AGE_MS) {
    if (await health(cached.session)) {
      cached.checkedAt = Date.now();
      return cached.session;
    }
    cached = null;
  }
  const live = await probe();
  if (live) return live;
  if (!waking) {
    waking = wake().finally(() => {
      waking = null;
    });
  }
  return waking;
}

async function wake(): Promise<Session> {
  launchDesktop();
  const deadline = Date.now() + WAKE_BUDGET_MS;
  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);
    const session = await probe();
    if (session) return session;
  }
  throw new NotInstalledError("desktop app did not answer within 8 s");
}

function launchDesktop(): void {
  const attempts: Array<[string, string[]]> =
    process.platform === "darwin"
      ? [
          ["open", ["-g", "-b", "app.pptrunner.desktop"]],
          ["open", ["-g", "-a", "PPTRunner"]],
          ["open", ["-g", "pptrunner://start-server"]],
        ]
      : process.platform === "win32"
        ? [
            ["explorer.exe", ["pptrunner://start-server"]],
            ["cmd", ["/c", "start", "", "pptrunner://start-server"]],
          ]
        : [["xdg-open", ["pptrunner://start-server"]]];

  for (const [command, args] of attempts) {
    try {
      const child = spawn(command, args, { stdio: "ignore", windowsHide: true, detached: true });
      child.on("error", () => undefined);
      child.unref();
    } catch (error) {
      warn(`wake command failed: ${command}`, error);
    }
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** Test helper: inject a session without touching the filesystem. */
export function setSessionForTests(session: Session, file = "<test>"): void {
  cached = { path: file, session, checkedAt: Date.now() };
}

export async function sessionFileAge(file: string): Promise<number | null> {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return null;
  }
}
