/**
 * HTTP bridge: token injection, fetch wrapper, inbox/outbox hand-off and job polling.
 * Contract: docs/contract/openapi.yaml (ADR-0016, ADR-0017).
 */

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, parse, resolve } from "node:path";

import { debug, warn } from "./log.js";
import { ensureDesktop, health as healthCheck, resetSessionCache, type Health, type Session } from "./launcher.js";

export class DesktopError extends Error {
  override readonly name = "DesktopError";
  readonly status: number;
  readonly code: string;
  readonly hint?: string;

  constructor(status: number, code: string, message: string, hint?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

export interface StagedFile {
  enginePath: string;
  sourcePath: string;
  sha256: string;
  direct: boolean;
}

export interface Progress {
  progress: number;
  total: number;
  stage?: string;
  stageProgress?: number;
}

export interface RenderJob {
  job_id: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  queue_position?: number | null;
  progress?: number;
  stage?: string | null;
  stage_progress?: number | null;
  eta_sec?: number | null;
  artifact_path?: string | null;
  duration_sec?: number | null;
  watermarked?: boolean | null;
  slide_count?: number;
  engine_version?: string;
  /** Non-fatal story diagnostics (a degraded `[focus]` target, a clamped pause) from the supplied narration. */
  warnings?: string[];
  error?: { code: string; message: string; hint?: string };
}

/** Inline directive vocabulary of the engine that will render the deck. Absent on older engines. */
export interface DirectiveCatalog {
  schema_version?: string;
  spec?: string;
  tags?: Array<{ name: string; value?: string; close?: string; example?: string }>;
  focus_effects?: string[];
  element_effects?: Array<{ name: string; role?: string; direction?: string; needs_geometry?: boolean }>;
  transitions?: Array<{ name: string; params?: string[] }>;
  limits?: Record<string, unknown>;
}

export interface ExtractResponse {
  source_path: string;
  slide_count: number;
  language: string;
  slides: Array<{
    index: number;
    title: string;
    body: string[];
    notes: string;
    notes_source: "speaker_notes" | "none";
    has_animation: boolean;
    /** Absent on engines that predate element exposure. */
    elements?: Array<{
      id: string;
      alias?: string;
      kind: string;
      text: string;
      bbox?: number[];
      row_headers?: string[];
    }>;
  }>;
  directives?: DirectiveCatalog;
}

const REQUEST_TIMEOUT_MS = 75_000;
const CANCEL_TIMEOUT_MS = 2_000;

export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: { session?: Session; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  let session = options.session ?? (await ensureDesktop());
  let networkRetry = 0;
  let authRetry = 0;

  for (;;) {
    try {
      return await fetchJson<T>(session, method, path, body, options.timeoutMs ?? REQUEST_TIMEOUT_MS, options.signal);
    } catch (error) {
      if (error instanceof DesktopError && error.status === 401 && authRetry === 0) {
        authRetry += 1;
        resetSessionCache();
        session = await ensureDesktop();
        continue;
      }
      if (isNetworkError(error) && networkRetry === 0) {
        networkRetry += 1;
        await sleep(100);
        continue;
      }
      throw error;
    }
  }
}

export async function getHealth(session?: Session): Promise<Health> {
  const target = session ?? (await ensureDesktop());
  const live = await healthCheck(target);
  if (!live) {
    throw new DesktopError(503, "E1106", "PPTRunner is not answering yet");
  }
  return live;
}

async function fetchJson<T>(
  session: Session,
  method: string,
  path: string,
  body: unknown,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  const controller = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, controller]) : controller;
  let response: Response;
  try {
    response = await fetch(`http://127.0.0.1:${session.port}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${session.token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combined,
    });
  } catch (error) {
    throw Object.assign(new Error((error as Error).message), { network: true });
  }

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as unknown) : undefined;
  if (!response.ok) {
    const envelope = (parsed as { error?: { code?: string; message?: string; hint?: string } } | undefined)?.error;
    throw new DesktopError(
      response.status,
      envelope?.code ?? `HTTP_${response.status}`,
      envelope?.message ?? `HTTP ${response.status}`,
      envelope?.hint,
    );
  }
  return parsed as T;
}

function isNetworkError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { network?: boolean }).network === true;
}

export async function sha256File(file: string): Promise<string> {
  const hash = createHash("sha256");
  await new Promise<void>((resolvePromise, reject) => {
    const stream = createReadStream(file);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolvePromise());
    stream.on("error", reject);
  });
  return hash.digest("hex");
}

/**
 * Copy the deck into the container inbox when the session has one. Without an inbox
 * (Windows standalone / dev) the original path is passed through unchanged.
 */
export async function stageFile(localPath: string): Promise<StagedFile> {
  if (!isAbsolute(localPath)) {
    throw new DesktopError(400, "E1001", "ppt_path must be an absolute path");
  }
  const info = await stat(localPath).catch(() => null);
  if (!info?.isFile()) {
    throw new DesktopError(400, "E1002", `Not a file: ${localPath}`);
  }
  if (extname(localPath).toLowerCase() !== ".pptx") {
    throw new DesktopError(400, "E1003", "Only .pptx files are accepted");
  }
  const sha256 = await sha256File(localPath);
  const session = await ensureDesktop();
  if (!session.inbox) {
    return { enginePath: localPath, sourcePath: localPath, sha256, direct: true };
  }
  await mkdir(session.inbox, { recursive: true });
  const destination = join(session.inbox, `${sha256}.pptx`);
  const existing = await stat(destination).catch(() => null);
  if (!existing) {
    // A unique .part per process: two agents may stage the same deck at the same time.
    const part = `${destination}.${process.pid}.${randomUUID()}.part`;
    await copyFile(localPath, part);
    try {
      await rename(part, destination);
    } catch (error) {
      const won = await stat(destination).then(() => true).catch(() => false);
      if (!won) throw error;
      await rm(part, { force: true }).catch(() => undefined);
    }
  }
  debug(`staged ${localPath} -> ${destination}`);
  return { enginePath: destination, sourcePath: localPath, sha256, direct: false };
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(() => true).catch(() => false);
}

/**
 * MSIX redirects a packaged app's AppData writes into
 * `%LOCALAPPDATA%\Packages\<PFN>\LocalCache\{Roaming,Local}` while the session still advertises the
 * logical `%APPDATA%`/`%LOCALAPPDATA%` path. An unpackaged MCP client cannot see that literal path, so
 * fall back to the packaged copy when the advertised one is absent (Windows MSIX only).
 */
async function resolveAppDataPath(file: string): Promise<string> {
  if (process.platform !== "win32" || !file) return file;
  if (await exists(file)) return file;
  const local = process.env.LOCALAPPDATA;
  if (!local) return file;
  const roots: Array<[string | undefined, string]> = [
    [process.env.APPDATA, "Roaming"],
    [local, "Local"],
  ];
  let packages: string[] | null = null;
  for (const [root, layer] of roots) {
    if (!root) continue;
    const prefix = root.endsWith("\\") ? root : `${root}\\`;
    if (!file.toLowerCase().startsWith(prefix.toLowerCase())) continue;
    const tail = file.slice(prefix.length);
    if (!packages) {
      packages = await readdir(join(local, "Packages")).catch(() => []);
    }
    for (const name of packages) {
      const candidate = join(local, "Packages", name, "LocalCache", layer, tail);
      if (await exists(candidate)) return candidate;
    }
  }
  return file;
}

/** Resolve the final path, add " (2)" on collisions, and copy unless it is already there. */
export async function deliver(
  artifactPath: string,
  target?: string,
  sourcePath?: string,
): Promise<string> {
  const source = await resolveAppDataPath(artifactPath);
  const wanted = target
    ? resolve(target)
    : sourcePath
      ? join(dirname(sourcePath), `${parse(sourcePath).name}.mp4`)
      : join(process.cwd(), basename(source));
  const finalPath = await uniquePath(wanted);
  if (resolve(source) === resolve(finalPath)) {
    return finalPath;
  }
  await mkdir(dirname(finalPath), { recursive: true });
  await copyFile(source, finalPath);
  return finalPath;
}

async function uniquePath(wanted: string): Promise<string> {
  const { dir, name, ext } = parse(wanted);
  let candidate = wanted;
  for (let index = 2; ; index += 1) {
    const exists = await stat(candidate).then(() => true).catch(() => false);
    if (!exists) return candidate;
    candidate = join(dir, `${name} (${index})${ext}`);
  }
}

/** Poll every second while a progress token is present. Returns a stop function. */
export function watchJob(
  jobId: string,
  onProgress: (progress: Progress) => void,
  signal?: AbortSignal,
  session?: Session,
): () => void {
  let stopped = false;
  let last = -1;
  const stop = () => {
    stopped = true;
    clearInterval(timer);
  };
  const tick = async () => {
    if (stopped) return;
    try {
      const job = await request<RenderJob>("GET", `/v1/render/${encodeURIComponent(jobId)}`, undefined, {
        session,
      });
      const progress = Math.max(last, job.progress ?? 0);
      last = progress;
      if (progress > 0 || job.status === "queued") {
        onProgress({ progress, total: 100, stage: job.stage ?? undefined });
      }
      if (job.status === "completed" && progress < 100) {
        onProgress({ progress: 100, total: 100, stage: undefined });
      }
      if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") {
        stop();
      }
    } catch (error) {
      warn(`progress polling stopped: ${(error as Error).message}`);
      stop();
    }
  };
  const timer = setInterval(() => void tick(), 1_000);
  signal?.addEventListener("abort", stop, { once: true });
  return stop;
}

/** Fire-and-forget cancellation used by the MCP `notifications/cancelled` path. */
export async function cancelJob(jobId: string, signal?: AbortSignal): Promise<void> {
  try {
    await request<void>(
      "POST",
      `/v1/render/${encodeURIComponent(jobId)}/cancel`,
      undefined,
      { signal: AbortSignal.timeout(CANCEL_TIMEOUT_MS), timeoutMs: CANCEL_TIMEOUT_MS },
    );
  } catch (error) {
    warn(`cancel ${jobId} failed: ${(error as Error).message}`);
  }
}

/** Remove a staged inbox copy after a successful delivery. */
export async function cleanupStaged(staged: StagedFile): Promise<void> {
  if (staged.direct) return;
  await rm(staged.enginePath, { force: true }).catch(() => undefined);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}
