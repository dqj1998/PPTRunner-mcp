#!/usr/bin/env node
/**
 * Fake desktop engine for bridge tests (P2). It implements the API v1 surface from
 * `openapi.yaml` in memory, writes a valid `session.json`, and enforces the same
 * auth/origin rules, so bridge tests never need the real desktop app.
 *
 * Usage:
 *   PPTR_FAKE_SESSION=/tmp/session.json node docs/contract/fake-desktop.mjs
 *
 * Optional env:
 *   PPTR_FAKE_TOKEN        fixed bearer token (default: random)
 *   PPTR_FAKE_ORIGIN       mas | standalone | dev | msix (default: dev)
 *   PPTR_FAKE_INBOX        inbox directory written to session.json
 *   PPTR_FAKE_OUTBOX       outbox directory written to session.json
 *   PPTR_FAKE_RENDER_MS    fake render duration (default: 800)
 *   PPTR_FAKE_SLIDES       slide count returned by extract/render (default: 3)
 *   PPTR_FAKE_NO_SESSION   set to 1 to skip writing session.json
 */

import { createServer } from "node:http";
import { randomBytes, randomUUID, createHash, timingSafeEqual } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SESSION_FILE = process.env.PPTR_FAKE_SESSION;
const TOKEN = process.env.PPTR_FAKE_TOKEN ?? randomBytes(32).toString("hex");
const ORIGIN = process.env.PPTR_FAKE_ORIGIN ?? "dev";
const INBOX = process.env.PPTR_FAKE_INBOX;
const OUTBOX = process.env.PPTR_FAKE_OUTBOX;
const RENDER_MS = Number(process.env.PPTR_FAKE_RENDER_MS ?? 800);
const SLIDE_COUNT = Number(process.env.PPTR_FAKE_SLIDES ?? 3);
const API_VERSION = 1;

const VOICES = ["af_heart", "am_michael", "jf_gongitsune", "zm_009", "zf_001"];

// Same snapshot the bridge generates its guide from, so extract can report a matching catalog.
const DIRECTIVES = JSON.parse(readFileSync(fileURLToPath(new URL("./directives.json", import.meta.url)), "utf8"));

const jobs = new Map();
const idempotency = new Map();
let activeJobId = null;
const queue = [];

function voiceLanguage(name) {
  if (name.startsWith("a") || name.startsWith("b")) return "en";
  if (name.startsWith("z")) return "zh";
  if (name.startsWith("j")) return "ja";
  return null;
}

function voiceGender(name) {
  const second = name[1];
  if (second === "f") return "female";
  if (second === "m") return "male";
  return null;
}

function listVoices() {
  return VOICES.map((label) => {
    const language = voiceLanguage(label);
    const gender = voiceGender(label);
    if (!language || !gender) return null;
    return { id: `kokoro:${label}`, label, language, gender, sample_rate: 24000 };
  }).filter(Boolean);
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function fail(res, status, code, message, hint) {
  send(res, status, { error: { code, message, ...(hint ? { hint } : {}) } });
}

function authorized(req) {
  const header = req.headers.authorization ?? "";
  const expected = `Bearer ${TOKEN}`;
  const got = Buffer.from(header);
  const want = Buffer.from(expected);
  return got.length === want.length && timingSafeEqual(got, want);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 128 * 1024) throw Object.assign(new Error("body too large"), { status: 413 });
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function jobView(job) {
  return {
    job_id: job.id,
    status: job.status,
    queue_position: job.status === "queued" ? queue.indexOf(job.id) + 1 : null,
    progress: job.progress,
    stage: job.stage,
    stage_progress: job.stageProgress,
    eta_sec: null,
    artifact_path: job.artifactPath,
    duration_sec: job.durationSec,
    watermarked: job.watermarked,
    slide_count: job.slideCount,
    engine_version: "1.2.0",
    ...(job.warnings?.length ? { warnings: job.warnings } : {}),
  };
}

function startNext() {
  if (activeJobId) return;
  const next = queue.shift();
  if (!next) return;
  const job = jobs.get(next);
  if (!job || job.status !== "queued") {
    startNext();
    return;
  }
  activeJobId = job.id;
  job.status = "running";
  job.stage = "draft";
  job.startedAt = Date.now();
  job.timer = setInterval(() => tick(job), 50);
}

function tick(job) {
  if (job.status !== "running") return;
  if (job.cancelRequested) {
    finish(job, "cancelled");
    return;
  }
  const elapsed = Date.now() - job.startedAt;
  const ratio = Math.min(1, elapsed / RENDER_MS);
  job.progress = Math.floor(ratio * 100);
  job.stageProgress = job.progress;
  job.stage = job.progress < 40 ? "draft" : job.progress < 75 ? "tts" : "render";
  if (ratio >= 1) finish(job, "completed");
}

function finish(job, status) {
  clearInterval(job.timer);
  job.status = status;
  job.stage = null;
  job.stageProgress = null;
  job.progress = status === "completed" ? 100 : job.progress;
  job.finishedAt = new Date().toISOString();
  if (status === "completed") {
    const dir = OUTBOX ?? "/tmp";
    mkdirSync(dir, { recursive: true });
    job.artifactPath = `${dir}/${job.id}.mp4`;
    writeFileSync(job.artifactPath, "fake mp4 bytes");
    job.durationSec = job.slideCount * 2;
    job.watermarked = true;
  }
  if (status === "cancelled" && job.artifactPath) {
    rmSync(job.artifactPath, { force: true });
  }
  if (activeJobId === job.id) activeJobId = null;
  startNext();
}

async function waitFor(job, waitMs) {
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    if (["completed", "failed", "cancelled"].includes(job.status)) return job;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return job;
}

// Directive targets the fake deck exposes; anything else degrades, like the real engine.
const KNOWN_TARGETS = new Set(["chart_1", "shape_2", "el_chart1", "el_shape2"]);

function storyWarnings(overrides) {
  if (!Array.isArray(overrides)) return [];
  const warnings = [];
  overrides.forEach((text, index) => {
    for (const match of String(text).matchAll(/\[(?:focus|reveal|hide)\s*:\s*([^\]|\n]+)/g)) {
      const target = match[1].trim();
      if (!KNOWN_TARGETS.has(target)) {
        warnings.push(
          `slide ${index + 1}: STORY006 focus target \`${target}\` not found; camera_overview used`,
        );
      }
    }
  });
  return warnings;
}

function createJob(body) {
  const id = randomUUID();
  const job = {
    id,
    status: "queued",
    progress: 0,
    stage: null,
    stageProgress: null,
    artifactPath: null,
    durationSec: null,
    watermarked: null,
    slideCount: SLIDE_COUNT,
    warnings: storyWarnings(body.script_overrides),
    cancelRequested: false,
    createdAt: new Date().toISOString(),
    finishedAt: null,
  };
  jobs.set(id, job);
  queue.push(id);
  startNext();
  return job;
}

function validateRender(body) {
  if (typeof body.ppt_path !== "string" || !body.ppt_path.startsWith("/")) {
    return ["E1002", "ppt_path must be an absolute path"];
  }
  if (typeof body.source_path !== "string" || body.source_path.length === 0) {
    return ["E1001", "source_path is required"];
  }
  if (body.output_name_hint !== undefined) {
    if (
      typeof body.output_name_hint !== "string" ||
      body.output_name_hint.length > 64 ||
      /[/\\:\u0000-\u001f]/.test(body.output_name_hint) ||
      body.output_name_hint.includes("..")
    ) {
      return ["E1001", "output_name_hint must be a single safe path segment"];
    }
  }
  if (body.voice_id !== undefined && !listVoices().some((v) => v.id === body.voice_id)) {
    return ["E1001", "voice_id is not in /v1/voices"];
  }
  if (
    body.language !== undefined &&
    !["ja", "zh", "en"].includes(body.language)
  ) {
    return ["E1001", "language must be ja, zh or en"];
  }
  if (body.script_overrides !== undefined) {
    if (!Array.isArray(body.script_overrides)) {
      return ["E1001", "script_overrides must be an array"];
    }
    if (body.script_overrides.length !== SLIDE_COUNT) {
      return [
        "E1001",
        `script_overrides has ${body.script_overrides.length} items, expected ${SLIDE_COUNT}`,
      ];
    }
  }
  return null;
}

const server = createServer(async (req, res) => {
  try {
    if (req.headers.origin) {
      return fail(res, 403, "E1107", "Origin header is not allowed");
    }
    if (!authorized(req)) {
      return fail(res, 401, "E1101", "Missing or invalid bearer token");
    }

    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const path = url.pathname;
    const method = req.method ?? "GET";

    if (method === "GET" && path === "/v1/health") {
      return send(res, 200, {
        ok: true,
        api: API_VERSION,
        app: "PPTRunner",
        version: "1.2.0",
        pid: process.pid,
        watermark_free: true,
        engines: { tts: "kokoro", voices: listVoices().length },
      });
    }

    if (method === "GET" && path === "/v1/voices") {
      const language = url.searchParams.get("language");
      if (language !== null && !["ja", "zh", "en"].includes(language)) {
        return fail(res, 400, "E1001", "language must be ja, zh or en");
      }
      const voices = listVoices().filter(
        (voice) => language === null || voice.language === language,
      );
      return send(res, 200, { voices });
    }

    if (method === "POST" && path === "/v1/ppt/extract") {
      const body = await readJson(req);
      if (typeof body.ppt_path !== "string" || body.ppt_path.length === 0) {
        return fail(res, 400, "E1001", "ppt_path is required");
      }
      if (
        typeof body.source_sha256 !== "string" ||
        !/^[a-f0-9]{64}$/.test(body.source_sha256)
      ) {
        return fail(res, 400, "E1001", "source_sha256 is required (64 lowercase hex)");
      }
      const slides = Array.from({ length: SLIDE_COUNT }, (_, index) => ({
        index: index + 1,
        title: `Slide ${index + 1}`,
        body: [`Body ${index + 1}`],
        notes: index === 0 ? "Opening line." : "",
        notes_source: index === 0 ? "speaker_notes" : "none",
        has_animation: false,
        elements:
          index === 0
            ? [
                {
                  id: "chart_1",
                  alias: "el_chart1",
                  kind: "chart",
                  text: "Revenue",
                  bbox: [0.1, 0.2, 0.5, 0.4],
                },
              ]
            : [
                {
                  id: "shape_2",
                  alias: "el_shape2",
                  kind: "shape",
                  text: `Point ${index + 1}`,
                  bbox: [0.1, 0.3, 0.8, 0.2],
                },
              ],
      }));
      return send(res, 200, {
        source_path: body.source_path ?? body.ppt_path,
        slide_count: SLIDE_COUNT,
        language: "en",
        slides,
        directives: DIRECTIVES,
      });
    }

    if (method === "POST" && path === "/v1/render") {
      const body = await readJson(req);
      const invalid = validateRender(body);
      if (invalid) return fail(res, 400, invalid[0], invalid[1]);

      const idempotencyKey =
        typeof body.client_request_id === "string" ? body.client_request_id : null;
      if (idempotencyKey && idempotency.has(idempotencyKey)) {
        return send(res, 200, jobView(jobs.get(idempotency.get(idempotencyKey))));
      }
      if (queue.length >= 8) {
        return fail(res, 429, "E1103", "Queue is full", "Retry after the current jobs finish");
      }

      const job = createJob(body);
      if (idempotencyKey) idempotency.set(idempotencyKey, job.id);

      const rawWait = Number(body.wait_ms);
      const waitMs = Number.isFinite(rawWait)
        ? Math.min(600000, Math.max(0, rawWait))
        : 60000;
      const settled = waitMs === 0 ? job : await waitFor(job, waitMs);
      const status = ["completed", "failed", "cancelled"].includes(settled.status)
        ? 200
        : 202;
      return send(res, status, jobView(settled));
    }

    const statusMatch = path.match(/^\/v1\/render\/([^/]+)$/);
    if (method === "GET" && statusMatch) {
      const job = jobs.get(decodeURIComponent(statusMatch[1]));
      if (!job) return fail(res, 404, "E1102", "Unknown job");
      return send(res, 200, jobView(job));
    }

    const cancelMatch = path.match(/^\/v1\/render\/([^/]+)\/cancel$/);
    if (method === "POST" && cancelMatch) {
      const job = jobs.get(decodeURIComponent(cancelMatch[1]));
      if (!job) return fail(res, 404, "E1102", "Unknown job");
      if (job.status === "queued") {
        const index = queue.indexOf(job.id);
        if (index >= 0) queue.splice(index, 1);
        finish(job, "cancelled");
      } else if (job.status === "running") {
        job.cancelRequested = true;
      }
      return send(res, 200, { job_id: job.id, status: job.status });
    }

    if (method === "GET" && path === "/v1/jobs") {
      const list = [...jobs.values()]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 20)
        .map((job) => ({
          job_id: job.id,
          status: job.status,
          progress: job.progress,
          queue_position: job.status === "queued" ? queue.indexOf(job.id) + 1 : null,
          slide_count: job.slideCount,
          created_at: job.createdAt,
          finished_at: job.finishedAt,
        }));
      return send(res, 200, { jobs: list });
    }

    return fail(res, 404, "E1002", `Unknown endpoint ${method} ${path}`);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return fail(res, 400, "E1001", "Malformed JSON body");
    }
    return fail(res, 500, "E5001", "Fake engine failure", String(error));
  }
});

function writeSession(port) {
  if (!SESSION_FILE || process.env.PPTR_FAKE_NO_SESSION === "1") return;
  mkdirSync(dirname(SESSION_FILE), { recursive: true, mode: 0o700 });
  const tmp = `${SESSION_FILE}.tmp`;
  const session = {
    schema: 1,
    port,
    token: TOKEN,
    version: "1.2.0",
    pid: process.pid,
    api: API_VERSION,
    origin: ORIGIN,
    started_at: new Date().toISOString(),
    ...(INBOX ? { inbox: INBOX } : {}),
    ...(OUTBOX ? { outbox: OUTBOX } : {}),
  };
  writeFileSync(tmp, `${JSON.stringify(session, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, SESSION_FILE);
  try {
    chmodSync(SESSION_FILE, 0o600);
  } catch {
    // Windows: ACL inheritance is acceptable; chmod is a no-op there.
  }
}

function shutdown() {
  if (SESSION_FILE && process.env.PPTR_FAKE_NO_SESSION !== "1") {
    try {
      rmSync(SESSION_FILE, { force: true });
    } catch {
      // Best effort on Windows.
    }
  }
  server.close(() => process.exit(0));
}

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  writeSession(address.port);
  console.error(
    `[fake-desktop] listening on 127.0.0.1:${address.port} pid=${process.pid} token_sha256=${createHash(
      "sha256",
    )
      .update(TOKEN)
      .digest("hex")
      .slice(0, 12)}`,
  );
});

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
