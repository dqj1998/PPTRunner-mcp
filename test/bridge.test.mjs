import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
  cancelJob,
  cleanupStaged,
  deliver,
  request,
  stageFile,
  watchJob,
} from "../dist/bridge.js";
import { ensureDesktop, resetSessionCache } from "../dist/launcher.js";
import { makeDeck, sleep, startFake } from "./helpers.mjs";

async function withFake(options, run) {
  const fake = await startFake(options);
  process.env.PPTR_SESSION_FILE = fake.session;
  resetSessionCache();
  try {
    await run(fake);
  } finally {
    delete process.env.PPTR_SESSION_FILE;
    resetSessionCache();
    await fake.stop();
  }
}

test("ensureDesktop discovers the session and stageFile copies into the inbox", async () => {
  await withFake({}, async (fake) => {
    const session = await ensureDesktop();
    assert.equal(session.port, fake.data.port);
    assert.equal(session.origin, "dev");

    const deck = await makeDeck(fake.dir);
    const staged = await stageFile(deck);
    assert.equal(staged.direct, false);
    assert.equal(staged.sourcePath, deck);
    assert.match(staged.enginePath, new RegExp(`${staged.sha256}\\.pptx$`));
    assert.equal(await readFile(staged.enginePath, "utf8"), await readFile(deck, "utf8"));
    await cleanupStaged(staged);
    await assert.rejects(stat(staged.enginePath));
  });
});

test("render, deliver and progress polling follow the contract", async () => {
  await withFake({ renderMs: 600 }, async (fake) => {
    const deck = await makeDeck(fake.dir);
    const staged = await stageFile(deck);
    const job = await request("POST", "/v1/render", {
      ppt_path: staged.enginePath,
      source_path: staged.sourcePath,
      wait_ms: 5000,
    });
    assert.equal(job.status, "completed");
    assert.equal(job.slide_count, 3);

    const target = join(fake.dir, "out.mp4");
    const delivered = await deliver(job.artifact_path, target);
    assert.equal(delivered, target);
    assert.equal(await readFile(target, "utf8"), "fake mp4 bytes");

    const progress = [];
    const slow = await request("POST", "/v1/render", {
      ppt_path: staged.enginePath,
      source_path: staged.sourcePath,
      wait_ms: 0,
    });
    assert.ok(["queued", "running"].includes(slow.status));
    const stop = watchJob(slow.job_id, (value) => progress.push(value.progress));
    for (let index = 0; index < 50 && progress.at(-1) !== 100; index += 1) {
      await sleep(100);
    }
    stop();
    assert.equal(progress.at(-1), 100);
    for (let index = 1; index < progress.length; index += 1) {
      assert.ok(progress[index] >= progress[index - 1], "progress must be monotonic");
    }
  });
});

test("cancelJob stops a running render and cancellation is idempotent", async () => {
  await withFake({ renderMs: 5000 }, async (fake) => {
    const deck = await makeDeck(fake.dir);
    const staged = await stageFile(deck);
    const job = await request("POST", "/v1/render", {
      ppt_path: staged.enginePath,
      source_path: staged.sourcePath,
      wait_ms: 0,
    });
    await cancelJob(job.job_id);
    let view;
    for (let index = 0; index < 100; index += 1) {
      view = await request("GET", `/v1/render/${job.job_id}`);
      if (view.status === "cancelled") break;
      await sleep(20);
    }
    assert.equal(view.status, "cancelled");
    assert.equal(view.artifact_path, null);
    await cancelJob(job.job_id);
    assert.equal((await request("GET", `/v1/render/${job.job_id}`)).status, "cancelled");
  });
});

test("two clients can stage the same deck concurrently", async () => {
  await withFake({}, async (fake) => {
    const deck = await makeDeck(fake.dir);
    const [first, second] = await Promise.all([stageFile(deck), stageFile(deck)]);
    assert.equal(first.enginePath, second.enginePath);
    assert.equal(await readFile(first.enginePath, "utf8"), await readFile(deck, "utf8"));
    await cleanupStaged(first);
  });
});

test("paths with spaces, CJK and emoji survive staging and delivery", async () => {
  await withFake({}, async (fake) => {
    const deck = await makeDeck(fake.dir, "培训 deck 🚀.pptx");
    const staged = await stageFile(deck);
    assert.equal(staged.direct, false);
    const target = join(fake.dir, "成品 视频 🎬.mp4");
    const artifact = join(fake.dir, "artifact.mp4");
    await writeFile(artifact, "bytes");
    assert.equal(await deliver(artifact, target), target);
    assert.equal(await readFile(target, "utf8"), "bytes");
    await cleanupStaged(staged);
  });
});

test("deliver adds a numeric suffix instead of overwriting", async () => {
  await withFake({}, async (fake) => {
    const artifact = join(fake.dir, "artifact.mp4");
    await writeFile(artifact, "one");
    const target = join(fake.dir, "video.mp4");
    await writeFile(target, "existing");
    const second = await deliver(artifact, target);
    assert.equal(second, join(fake.dir, "video (2).mp4"));
    assert.equal(await readFile(second, "utf8"), "one");
    assert.equal(await readFile(target, "utf8"), "existing");
  });
});
