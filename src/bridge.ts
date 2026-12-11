/**
 * HTTP bridge to the desktop app: token injection, fetch wrapper, inbox/outbox
 * file hand-off and job polling. P0 freezes the surface; P2 implements it.
 *
 * Contract: docs/contract/openapi.yaml.
 */

import type { Session } from "./launcher.js";

export interface DesktopError extends Error {
  status: number;
  code: string;
  hint?: string;
}

export interface StagedFile {
  /** Path the engine may read: the inbox copy on sandboxed builds. */
  enginePath: string;
  /** Original user path, used only for logging and default naming. */
  sourcePath: string;
  sha256: string;
  /** True when `enginePath === sourcePath` (Windows / non-sandboxed). */
  direct: boolean;
}

export interface Progress {
  progress: number;
  total: number;
  stage?: string;
  stageProgress?: number;
}

/** Imported lazily in P2 so the P0 scaffold keeps the public surface readable. */
export type BridgeSession = Session;

export async function request<T>(
  _method: string,
  _path: string,
  _body?: unknown,
  _options?: { session?: Session; signal?: AbortSignal },
): Promise<T> {
  throw new Error("P2: HTTP request wrapper is not implemented yet");
}

export async function stageFile(_localPath: string): Promise<StagedFile> {
  throw new Error("P2: inbox staging is not implemented yet");
}

export async function deliver(
  _artifactPath: string,
  _target?: string,
  _sourcePath?: string,
): Promise<string> {
  throw new Error("P2: artifact delivery is not implemented yet");
}

export function watchJob(
  _jobId: string,
  _onProgress: (progress: Progress) => void,
  _signal?: AbortSignal,
): () => void {
  throw new Error("P2: progress polling is not implemented yet");
}

export async function cancelJob(
  _jobId: string,
  _signal?: AbortSignal,
): Promise<void> {
  throw new Error("P2: render cancellation is not implemented yet");
}
