# PPTRunner MCP

Turn a PowerPoint deck into a narrated MP4 from your AI agent — **locally, offline, no cloud**.

`@pptrunner/mcp` is a thin MCP (Model Context Protocol) bridge. It discovers the PPTRunner desktop
app on the same machine, starts it when needed, forwards the four tools over loopback HTTP, and
copies the finished video back to the path you asked for. Rendering, narration, effects and
licensing stay inside the closed-source PPTRunner engine.

![PPT Runner MCP demo](docs/assets/demo.gif)

[![PPTRunner MCP server](https://glama.ai/mcp/servers/dqj1998/PPTRunner-mcp/badges/score.svg)](https://glama.ai/mcp/servers/dqj1998/PPTRunner-mcp)

## Status

P0–P2 are implemented and tested. The desktop app is required. macOS MAS sandbox (dev-signed) is
verified for session, staging, rendering and URL wake-up; Windows MSIX packaged builds are still
being verified. Linux is best-effort.

## Install

```bash
npx -y @pptrunner/mcp
```

The first tool call may start the PPTRunner desktop app silently. If the app is not installed, the
tool returns installation links instead of throwing (`isError: false`), so the agent can keep the
conversation going.

### Claude Desktop

`claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "pptrunner": {
      "command": "npx",
      "args": ["-y", "@pptrunner/mcp"]
    }
  }
}
```

### Cursor

`.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "pptrunner": {
      "command": "npx",
      "args": ["-y", "@pptrunner/mcp"]
    }
  }
}
```

### OpenCode

`opencode.json`:

```json
{
  "mcp": {
    "servers": {
      "pptrunner": {
        "type": "local",
        "command": ["npx", "-y", "@pptrunner/mcp"]
      }
    }
  }
}
```

### Cline

`cline_mcp_settings.json`:

```json
{
  "mcpServers": {
    "pptrunner": {
      "command": "npx",
      "args": ["-y", "@pptrunner/mcp"]
    }
  }
}
```

## Tools

| Tool | Arguments | What it does |
|---|---|---|
| `list_voices` | `language?: "ja" \| "zh" \| "en"` | Lists installed Kokoro voices with id, gender and sample rate. |
| `extract_ppt_script` | `ppt_path` | Returns slide titles, visible text and speaker notes as a JSON array. |
| `render_ppt_video` | `ppt_path`, `output_path?`, `voice_id?`, `language?`, `script_overrides?`, `wait_ms?` | Renders the deck. Without `script_overrides` the engine runs the same draft/effect stage as the desktop app; with overrides it keeps your narration and still adds deterministic focus/reveal/transitions. |
| `check_render_status` | `job_id` | Follows a job that did not finish inside `wait_ms`; terminal success returns the same text as a completed render. |

`render_ppt_video` returns `200 completed` inside the call or `202` with a `job_id`. Default
`wait_ms` is 60 s; pass `0` to return immediately. One render runs at a time; up to eight queue.

## How it works

```text
MCP client (Claude Desktop / Cursor / OpenCode / Cline)
        │ stdio JSON-RPC
        ▼
@pptrunner/mcp (this package)
        │ http://127.0.0.1:<random port>, bearer token from session.json
        ▼
PPTRunner desktop app → pptr-pipeline → LibreOffice / Chromium / ffmpeg / Kokoro TTS
```

- Everything runs on the machine; the bridge makes no outbound requests.
- The engine writes only into its own outbox. The bridge copies the artifact to your
  `output_path` (or next to the deck) and removes the inbox copy.
- Any request with an `Origin` header is rejected, so a web page cannot drive the local API.

## Security and privacy

- Loopback only (`127.0.0.1`), random port, 64-hex bearer token in a `0600` session file.
- No telemetry, no upload, no account.
- Deck text, notes and generated audio never leave the machine.
- See [`SECURITY.md`](SECURITY.md) for the threat model and reporting.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "PPTRunner desktop app is not installed" | Install it (macOS: https://pptrunner.com/en/download.html; Windows: https://apps.microsoft.com/detail/9MZ9ZPHM79WZ), open it once, retry. |
| `E1101` | The desktop app was restarted; the bridge re-reads `session.json` and retries once. If it persists, restart PPTRunner. |
| `E5002` | A voice/model pack is missing. Open PPTRunner and download it. |
| `E1102` | The job expired because the app restarted. Start the render again. |
| `npx` is slow | Use a global install (`npm i -g @pptrunner/mcp`) or pin the version. |

## Limitations

- Requires the PPTRunner desktop app (macOS 14+ / Windows 10 22H2+); Linux is best-effort.
- One render at a time, queue of eight; jobs live in the app process and disappear on restart.
- Effects are faithful to the deck and the app's generation stage. A deck with no native animation
  still gets camera moves/transitions from PPTRunner, but the bridge does not invent effects.
- MAS and Windows MSIX packaged wake-up are not yet certified; see the app repository's verification
  record.

## Development

```bash
npm ci
npm run typecheck
npm run lint:openapi
npm test
```

The contract lives in [`docs/contract/`](https://github.com/dqj1998/PPTRunner-mcp/tree/main/docs/contract). `docs/contract/fake-desktop.mjs` is an
in-memory engine used by the tests. Node 20 or newer.

## License

Apache-2.0. PPTRunner itself is proprietary software; the name and logo are trademarks of amiPro LLC.
