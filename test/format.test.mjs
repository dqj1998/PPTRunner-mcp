import test from "node:test";
import assert from "node:assert/strict";

import { DesktopError } from "../dist/bridge.js";
import { NotInstalledError } from "../dist/launcher.js";
import { MACOS_DOWNLOAD_URL, WINDOWS_STORE_URL } from "../dist/links.js";
import { NOT_INSTALLED, describeError, renderText } from "../dist/tools.js";

const job = (overrides) => ({
  job_id: "job-1",
  status: "completed",
  slide_count: 3,
  duration_sec: 6,
  watermarked: true,
  artifact_path: "/tmp/out.mp4",
  ...overrides,
});

test("the not-installed text is the frozen snapshot with both links", () => {
  assert.ok(NOT_INSTALLED.includes(MACOS_DOWNLOAD_URL));
  assert.ok(NOT_INSTALLED.includes(WINDOWS_STORE_URL));
  const result = describeError(new NotInstalledError("absent"));
  assert.equal(result.isError, false);
  assert.equal(result.content[0].text, NOT_INSTALLED);
});

test("watermarked, pro, queued, running and cancelled copies are stable", () => {
  assert.match(
    renderText(job({})),
    /^Video successfully rendered to: \/tmp\/out\.mp4 \(Duration: 6s\)\.\n\[Note: Generated with PPTRunner Free Tier/,
  );
  assert.match(
    renderText(job({ watermarked: false, duration_sec: null })),
    /\(Duration: unknown, Watermark-free Pro export\)\.$/,
  );
  assert.match(
    renderText(job({ status: "queued", queue_position: 2 })),
    /Render queued \(job_id: job-1, 3 slides, position 2\)/,
  );
  assert.match(
    renderText(job({ status: "running", progress: 42, stage: "tts" })),
    /Render in progress: 42% \(stage: tts\)\. Call check_render_status with job_id: job-1/,
  );
  assert.equal(renderText(job({ status: "cancelled" })), "Render cancelled (job_id: job-1).");
});

test("engine warnings follow a completed render and never touch the frozen first lines", () => {
  const withWarnings = job({
    warnings: ["slide 2: STORY006 focus target `chart_9` not found; camera_overview used"],
  });
  const text = renderText(withWarnings);
  assert.match(text, /^Video successfully rendered to: \/tmp\/out\.mp4 \(Duration: 6s\)\./);
  assert.ok(text.endsWith("\nWarnings:\n- slide 2: STORY006 focus target `chart_9` not found; camera_overview used"));
  assert.ok(!renderText(job({ warnings: [] })).includes("Warnings:"));
});

test("user-fixable errors return isError:false and contract errors keep the code", () => {
  const notFound = describeError(new DesktopError(404, "E1102", "Unknown job"));
  assert.equal(notFound.isError, false);
  assert.match(notFound.content[0].text, /Call render_ppt_video again/);

  const missingPack = describeError(new DesktopError(500, "E5002", "Kokoro voice pack is missing"));
  assert.equal(missingPack.isError, false);
  assert.match(missingPack.content[0].text, /download the missing model or voice pack/);

  const invalid = describeError(new DesktopError(400, "E1001", "bad field", "send an absolute path"));
  assert.equal(invalid.isError, true);
  assert.match(invalid.content[0].text, /E1001: bad field/);
  assert.match(invalid.content[0].text, /send an absolute path/);
});
