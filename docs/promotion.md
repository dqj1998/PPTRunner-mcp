# Listing and promotion copy (P5)

Status (2026-12-23): README first screen and entry copy updated per the 2026-12-19 P3 audit (M5):
hard keywords `.pptx`, `MP4`, `narrated`, `local`, `offline`, `Kokoro`, `TTS`, `no cloud upload`.
User lexicon (1.3.1 backup/incremental import) added to README and the long description.
Glama repo sync picked up the README tagline/body, but the Glama backend meta description
(`Render PowerPoint decks to narrated MP4 videos locally through four MCP tools.`) and category
record still need a manual update from a signed-in Glama maintainer session (2026-12-23 check).

Listing status:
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

## Short description / meta description (≤ 160 chars)

> Render PowerPoint (.pptx) decks to narrated MP4 locally via MCP: offline Kokoro TTS, no cloud upload, no cloud account, no Python/FFmpeg setup.

## Tagline (≤ 160 chars)

> Turn .pptx decks into narrated MP4s from your AI agent — local Kokoro TTS, offline, no cloud upload.

## Long description

> PPTRunner MCP is a local bridge to the PPTRunner desktop app. Give your agent a `.pptx`; it
> extracts the script, picks an installed Kokoro voice (local TTS), renders on your machine and
> returns the MP4 path. No cloud upload, no cloud account, no API keys for rendering. Four tools:
> list voices, extract script, render video, check status. One render at a time, up to eight queued;
> cancellation follows the MCP protocol. The desktop app is required (macOS 14+ on Apple Silicon,
> Windows 10 19045+ or Windows 11); Linux is best-effort. Free exports include a watermark; Pro
> Annual $69/year and Lifetime $199 one-time are purchased on the official website (prices follow
> the live site). Paid licenses are offered only outside mainland China (overseas, Hong Kong,
> Macao and Taiwan). The desktop app also has a user pronunciation lexicon (teach names and terms
> once; narration, subtitles, drafts and translations apply `[say: ...]` automatically); 1.3.1
> (macOS, released 2026-12-21) adds backup to file and incremental import, keeping existing
> entries, up to 5,000 entries, local file only — no cloud sync. Windows Store update is rolling out.

## Directory blurbs

| Site | Field | Copy |
|---|---|---|
| Smithery | display name | PPTRunner — local PPTX to narrated MP4 |
| Smithery | tags | video, powerpoint, offline, tts, productivity |
| Glama | meta description | Render PowerPoint (.pptx) decks to narrated MP4 locally via MCP: offline Kokoro TTS, no cloud upload, no cloud account, no Python/FFmpeg setup. |
| Glama | tagline | Turn .pptx decks into narrated MP4s from your AI agent — local Kokoro TTS, offline, no cloud upload. |
| Glama | category (observed on page) | Multimedia Processing / Text-to-Speech / Workplace & Productivity (GUIDE §6 records `Multimedia / Video`; update GUIDE to match the live listing, do not change the site) |
| PulseMCP | one-liner | Render PowerPoint (.pptx) decks to narrated MP4 locally via MCP: offline Kokoro TTS, no cloud upload. |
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
