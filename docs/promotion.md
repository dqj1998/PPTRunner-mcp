# Listing and promotion copy (P5)

Status (2026-12-13):
- **Official MCP Registry**: published `io.github.dqj1998/pptrunner-mcp` 0.1.5 via GitHub OIDC.
- **Glama**: approved 2026-12-12. Listing: https://glama.ai/mcp/servers/dqj1998/PPTRunner-mcp
  (README badge/backlink added to the project). Evaluated 2026-12-12 23:00: TDQS 4/5.0 across
  the 4 tools; the listing renders the README.
- **Smithery**: the site is now part of Arcade and the MCP proxy is shut down; no clear listing path.
- **PulseMCP**: submissions paused (since 2026-09-03); it asks for the Official Registry instead.
- **mcp.so**: paid $69 one-time; skipped by product decision.
- **mcp.directory**: submitted 2026-12-16 (free), pending review.
- **GitHub PRs**: awesome-mcp-servers PR #22759 opened 2026-12-12; the Glama score (4/5.0) was
  posted in reply to the badge check on 2026-12-13.

## Canonical keywords

Use exactly these in directory descriptions and the README first screen:

- `local pptx to video mcp`
- `offline kokoro tts`
- `privacy-first presentation video`
- `zero python ffmpeg setup`

## Short description (≤ 160 chars)

> Turn PowerPoint decks into narrated MP4 videos locally from Claude, Cursor or any MCP client.
> Offline, private, no Python/FFmpeg setup.

## Long description

> PPTRunner MCP is a local bridge to the PPTRunner desktop app. Give your agent a `.pptx`; it
> extracts the script, picks an installed Kokoro voice, renders on your machine and returns the MP4
> path. No upload, no cloud, no API keys for rendering. Four tools: list voices, extract script,
> render video, check status. One render at a time, up to eight queued; cancellation follows the MCP
> protocol. macOS and Windows are supported; Linux is best-effort.

## Directory blurbs

| Site | Field | Copy |
|---|---|---|
| Smithery | display name | PPTRunner — local PPTX to narrated MP4 |
| Smithery | tags | video, powerpoint, offline, tts, productivity |
| Glama | category | Multimedia / Video |
| PulseMCP | one-liner | Render PowerPoint decks to narrated MP4 locally from any MCP client. |
| mcp.so | category | Productivity / Video |

`smithery.yaml` and `glama.json` are in the repository root. Smithery starts the server with
`npx -y @pptrunner/mcp`; no configuration is required.

## Cross-promotion PR template

> Hi — if your tool generates `.pptx` files, users often need a narrated video next. PPTRunner MCP
> renders decks locally (Kokoro TTS, no cloud) and returns the MP4 path:
>
> ```text
> Need to turn the generated .pptx into a narrated MP4 offline?
> Use @pptrunner/mcp (local Kokoro TTS): https://github.com/dqj1998/PPTRunner-mcp
> ```
>
> No affiliation; happy to remove if it does not fit.

Targets: `python-pptx` wrappers, Marp exporters, PPT-generation MCP servers. Keep one PR per
project, disclose the relationship and do not mass-post.

## Launch assets

- `docs/assets/demo.gif` — 6 s, from a real local render (no mock).
- `examples/01-deck-to-video.md`, `02-multilingual-training.md`, `03-repo-to-product-demo.md`.
- Screenshots of the tool call/result can be taken from the acceptance JSONL, not staged.

## Submission checklist

- [x] `npm publish --access public --provenance`（0.1.0，2026-12-12）
- [ ] Smithery: reassess after the Arcade change (proxy shut down)
- [x] Glama: approved; listing https://glama.ai/mcp/servers/dqj1998/PPTRunner-mcp
- [x] awesome-mcp-servers: PR https://github.com/punkpeye/awesome-mcp-servers/pull/22759
- [ ] PulseMCP: paused; wait for reopening (Official Registry is the substitute)
- [ ] mcp.so: $69 paid; skipped
- [x] mcp.directory: submitted 2026-12-16 (free), pending review
- [ ] `awesome-mcp-servers` PR (Multimedia/Video)
- [ ] Official `modelcontextprotocol/servers` PR (only if it meets their scope)
- [ ] Record submission date and listing URL in this file
