# Listing and promotion copy (P5)

Status: copy prepared; directory submissions require the maintainer's accounts.
Do not claim packaged MAS/Windows wake-up until the P3 records exist.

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
- [ ] Smithery: connect repo, verify tool list and start command
- [ ] Glama: verify `glama.json` and maintainer
- [ ] PulseMCP: submit name, description, repository, npm package
- [ ] mcp.so: submit with tags Multimedia/Video
- [ ] `awesome-mcp-servers` PR (Multimedia/Video)
- [ ] Official `modelcontextprotocol/servers` PR (only if it meets their scope)
- [ ] Record submission date and listing URL in this file
