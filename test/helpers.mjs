import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

export async function startFake({ renderMs = 400, slides = 3 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "pptr-mcp-test-"));
  const session = join(dir, "session.json");
  const inbox = join(dir, "inbox");
  const outbox = join(dir, "outbox");
  await mkdir(inbox, { recursive: true });
  await mkdir(outbox, { recursive: true });
  const child = spawn(process.execPath, [join(ROOT, "docs/contract/fake-desktop.mjs")], {
    env: {
      ...process.env,
      PPTR_FAKE_SESSION: session,
      PPTR_FAKE_INBOX: inbox,
      PPTR_FAKE_OUTBOX: outbox,
      PPTR_FAKE_RENDER_MS: String(renderMs),
      PPTR_FAKE_SLIDES: String(slides),
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  const deadline = Date.now() + 5_000;
  let data;
  while (Date.now() < deadline) {
    try {
      data = JSON.parse(await readFile(session, "utf8"));
      break;
    } catch {
      if (child.exitCode !== null) {
        throw new Error(`fake desktop exited: ${stderr}`);
      }
      await sleep(50);
    }
  }
  if (!data) throw new Error(`fake desktop did not write session.json: ${stderr}`);
  return {
    dir,
    session,
    inbox,
    outbox,
    data,
    child,
    async stop() {
      child.kill("SIGTERM");
      await new Promise((resolve) => {
        if (child.exitCode !== null) resolve();
        else child.once("exit", resolve);
        setTimeout(resolve, 1_000);
      });
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export async function makeDeck(dir, name = "deck.pptx") {
  const path = join(dir, name);
  await writeFile(path, Buffer.from(`fake pptx ${name}`));
  return path;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
