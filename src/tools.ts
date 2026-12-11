/**
 * The four MCP tools. Result strings are frozen in docs/contract/openapi.yaml §4.5.
 */

import { randomUUID } from "node:crypto";
import { parse } from "node:path";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import {
  DesktopError,
  cancelJob,
  cleanupStaged,
  deliver,
  request,
  stageFile,
  watchJob,
  type ExtractResponse,
  type RenderJob,
  type StagedFile,
} from "./bridge.js";
import { NotInstalledError } from "./launcher.js";
import { MACOS_DOWNLOAD_URL, WINDOWS_STORE_URL } from "./links.js";
import { debug } from "./log.js";
import { PKG } from "./version.js";

const NOT_INSTALLED = `PPTRunner desktop app is not installed (or not running).

Install it to render PowerPoint decks to MP4 locally:
- macOS: ${MACOS_DOWNLOAD_URL}
- Windows: ${WINDOWS_STORE_URL}

After installing, open PPTRunner once so its local service can start, then call this tool again.
Files stay on this machine; no cloud service is involved.`;

const LANGUAGE = z.enum(["ja", "zh", "en"]);

interface Delivery {
  sourcePath: string;
  outputPath?: string;
  staged?: StagedFile;
}

const deliveries = new Map<string, Delivery>();

function text(value: string, isError = false): CallToolResult {
  return { content: [{ type: "text", text: value }], isError };
}

function describeError(error: unknown): CallToolResult {
  if (error instanceof NotInstalledError) {
    return text(NOT_INSTALLED, false);
  }
  if (error instanceof DesktopError) {
    if (error.code === "E1101") {
      return text(
        "PPTRunner is running but rejected the API token. Restart the desktop app, then call the tool again.",
        false,
      );
    }
    if (error.code === "E1102") {
      return text(
        "That render job is no longer available (the desktop app may have restarted). Call render_ppt_video again.",
        false,
      );
    }
    if (error.code === "E5002") {
      return text(
        `${error.message}\nOpen PPTRunner and download the missing model or voice pack, then retry.`,
        false,
      );
    }
    const hint = error.hint ? `\n${error.hint}` : "";
    return text(`PPTRunner error ${error.code}: ${error.message}${hint}`, true);
  }
  return text(`Unexpected error: ${(error as Error)?.message ?? String(error)}`, true);
}

function renderText(job: RenderJob, path?: string): string {
  const duration = job.duration_sec !== null && job.duration_sec !== undefined ? `${job.duration_sec}s` : "unknown";
  switch (job.status) {
    case "completed": {
      const target = path ?? job.artifact_path ?? "";
      if (job.watermarked) {
        return `Video successfully rendered to: ${target} (Duration: ${duration}).\n[Note: Generated with PPTRunner Free Tier (includes corner watermark). Open the PPTRunner desktop app to upgrade and export watermark-free videos.]`;
      }
      return `Video successfully rendered to: ${target} (Duration: ${duration}, Watermark-free Pro export).`;
    }
    case "queued":
      return `Render queued (job_id: ${job.job_id}, ${job.slide_count ?? 0} slides, position ${job.queue_position ?? "?"}). Call check_render_status with this job_id to follow progress.`;
    case "running": {
      const stage = job.stage ?? "render";
      return `Render in progress: ${job.progress ?? 0}% (stage: ${stage}). Call check_render_status with job_id: ${job.job_id} to follow progress.`;
    }
    case "cancelled":
      return `Render cancelled (job_id: ${job.job_id}).`;
    case "failed":
      return `Render failed (job_id: ${job.job_id}): ${job.error?.message ?? "unknown error"}`;
  }
}

async function finishDelivery(job: RenderJob, delivery?: Delivery): Promise<string> {
  if (!job.artifact_path) {
    return job.artifact_path ?? "";
  }
  const target = await deliver(job.artifact_path, delivery?.outputPath, delivery?.sourcePath);
  if (delivery?.staged) {
    await cleanupStaged(delivery.staged);
  }
  deliveries.delete(job.job_id);
  return target;
}

const listVoicesSchema = { language: LANGUAGE.optional() };

async function listVoices(args: { language?: "ja" | "zh" | "en" }): Promise<CallToolResult> {
  try {
    const query = args.language ? `?language=${args.language}` : "";
    const result = await request<{ voices: Array<{ id: string; label: string; language: string; gender: string; sample_rate: number }> }>(
      "GET",
      `/v1/voices${query}`,
    );
    const lines = [`Installed voices (${result.voices.length}):`, ""];
    for (const language of ["ja", "zh", "en"]) {
      const group = result.voices.filter((voice) => voice.language === language);
      if (group.length === 0) continue;
      lines.push(`${language}: ${group.map((voice) => `${voice.id} (${voice.gender})`).join(", ")}`);
    }
    lines.push("", "```json", JSON.stringify(result.voices, null, 2), "```");
    return text(lines.join("\n"));
  } catch (error) {
    return describeError(error);
  }
}

const extractSchema = {
  ppt_path: z.string().min(1).describe("Absolute path to the .pptx file"),
};

async function extract(args: { ppt_path: string }): Promise<CallToolResult> {
  let staged: StagedFile | undefined;
  try {
    staged = await stageFile(args.ppt_path);
    const deck = await request<ExtractResponse>("POST", "/v1/ppt/extract", {
      ppt_path: staged.enginePath,
      source_sha256: staged.sha256,
      source_path: staged.sourcePath,
    });
    const withNotes = deck.slides.filter((slide) => slide.notes_source === "speaker_notes").length;
    const animated = deck.slides.filter((slide) => slide.has_animation).length;
    const summary = `Deck: ${deck.slide_count} slides, language ${deck.language}, ${withNotes} with speaker notes, ${animated} with animation.`;
    return text(`${summary}\n\n\`\`\`json\n${JSON.stringify(deck.slides, null, 2)}\n\`\`\``);
  } catch (error) {
    return describeError(error);
  } finally {
    if (staged) await cleanupStaged(staged);
  }
}

const renderSchema = {
  ppt_path: z.string().min(1).describe("Absolute path to the .pptx file"),
  output_path: z.string().min(1).optional().describe("Final MP4 path; defaults to the deck's directory"),
  voice_id: z.string().min(1).optional().describe("Voice id from list_voices (for example kokoro:af_heart)"),
  language: LANGUAGE.optional(),
  script_overrides: z.array(z.string()).optional().describe("One narration string per visible slide"),
  wait_ms: z.number().int().min(0).max(600_000).optional(),
};

interface RenderArgs {
  ppt_path: string;
  output_path?: string;
  voice_id?: string;
  language?: "ja" | "zh" | "en";
  script_overrides?: string[];
  wait_ms?: number;
}

async function render(
  args: RenderArgs,
  extra: { signal: AbortSignal; _meta?: { progressToken?: string | number }; sendNotification: (notification: unknown) => Promise<void> },
): Promise<CallToolResult> {
  let staged: StagedFile | undefined;
  try {
    staged = await stageFile(args.ppt_path);
    const body = {
      ppt_path: staged.enginePath,
      source_path: staged.sourcePath,
      ...(args.output_path ? { output_name_hint: parse(args.output_path).name } : {}),
      ...(args.voice_id ? { voice_id: args.voice_id } : {}),
      ...(args.language ? { language: args.language } : {}),
      ...(args.script_overrides ? { script_overrides: args.script_overrides } : {}),
      wait_ms: args.wait_ms ?? 60_000,
      client_request_id: randomUUID(),
      client: `mcp/${PKG.version}`,
    };
    const waitMs = args.wait_ms ?? 60_000;
    const job = await request<RenderJob>("POST", "/v1/render", body, {
      signal: extra.signal,
      timeoutMs: Math.min(waitMs + 30_000, 640_000),
    });
    const delivery: Delivery = {
      sourcePath: staged.sourcePath,
      outputPath: args.output_path,
      staged,
    };
    deliveries.set(job.job_id, delivery);

    if (job.status === "completed") {
      const target = await finishDelivery(job, delivery);
      return text(renderText(job, target));
    }

    if (extra._meta?.progressToken !== undefined) {
      const token = extra._meta.progressToken;
      watchJob(
        job.job_id,
        (progress) => {
          void extra
            .sendNotification({
              method: "notifications/progress",
              params: {
                progressToken: token,
                progress: progress.progress,
                total: progress.total,
                ...(progress.stage ? { message: progress.stage } : {}),
              },
            })
            .catch((error) => debug(`progress notification failed: ${(error as Error).message}`));
        },
        extra.signal,
      );
    }

    return text(renderText(job));
  } catch (error) {
    if (staged) await cleanupStaged(staged);
    return describeError(error);
  }
}

const statusSchema = { job_id: z.string().min(1) };

async function status(
  args: { job_id: string },
  extra: { signal: AbortSignal },
): Promise<CallToolResult> {
  try {
    const job = await request<RenderJob>("GET", `/v1/render/${encodeURIComponent(args.job_id)}`, undefined, {
      signal: extra.signal,
    });
    if (job.status === "completed") {
      const delivery = deliveries.get(args.job_id);
      if (delivery) {
        const target = await finishDelivery(job, delivery);
        return text(renderText(job, target));
      }
      // A different bridge process started this job: report the engine path instead of copying into cwd.
      return text(renderText(job, job.artifact_path ?? undefined));
    }
    if (job.status === "cancelled") {
      deliveries.delete(args.job_id);
    }
    return text(renderText(job));
  } catch (error) {
    if (extra.signal.aborted) {
      await cancelJob(args.job_id);
    }
    return describeError(error);
  }
}

const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  openWorldHint: false,
};
const RENDER_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

export function registerTools(server: McpServer): void {
  server.registerTool(
    "list_voices",
    {
      title: "List PPTRunner voices",
      description:
        "Use this when the user needs to pick a narration voice or asks which languages are available. Returns installed Kokoro voices grouped by language.",
      inputSchema: listVoicesSchema,
      annotations: READ_ONLY,
    },
    (args) => listVoices(args),
  );

  server.registerTool(
    "extract_ppt_script",
    {
      title: "Extract a slide script",
      description:
        "Use this when you need the deck's titles, visible text and speaker notes before rewriting narration. Returns a human summary plus a JSON array.",
      inputSchema: extractSchema,
      annotations: READ_ONLY,
    },
    (args) => extract(args),
  );

  server.registerTool(
    "render_ppt_video",
    {
      title: "Render a deck to MP4",
      description:
        "Use this when the user asks to turn a .pptx into a narrated video. Starts a local render; if it does not finish inside wait_ms, follow the returned job_id with check_render_status.",
      inputSchema: renderSchema,
      annotations: RENDER_ANNOTATIONS,
    },
    (args, extra) =>
      render(args, {
        signal: extra.signal,
        _meta: extra._meta as { progressToken?: string | number } | undefined,
        sendNotification: (notification) =>
          extra.sendNotification(notification as never) as Promise<void>,
      }),
  );

  server.registerTool(
    "check_render_status",
    {
      title: "Check a render job",
      description:
        "Use this after render_ppt_video returned a job_id. Terminal success returns the same text as a completed render.",
      inputSchema: statusSchema,
      annotations: READ_ONLY,
    },
    (args, extra) => status(args, { signal: extra.signal }),
  );
}

export { NOT_INSTALLED, describeError, renderText, text };
