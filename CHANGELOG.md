# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Synced `docs/contract/directives.json` with the desktop app's catalog: `[focus: …]` now accepts an optional
  `[/focus]` closing marker to hold the camera move and highlight across longer narration. The generated guide
  and README describe the paired form, and the engine-vs-guide note reports an older app that does not accept
  `[/focus]` instead of letting the agent write a directive that fails the render.

## [0.1.5] - 2026-12-13

### Added

- Server `instructions` carry the inline directive syntax (`[say]`, `[pause]`, `[focus]`, `[reveal]`, `[hide]`,
  `[transition]`, …), so an agent can write narration that uses the desktop effects instead of plain prose.
  `script_overrides` points at it.
- `extract_ppt_script` returns per-slide `elements` (id, alias, kind, text, bbox, row headers): the targets
  `[focus]`, `[reveal]` and `[hide]` accept. Engines older than this revision omit it.
- `extract_ppt_script` also returns the engine's `directives` catalog: tag names, focus/reveal/hide effects,
  transitions and allowed ranges, generated in the desktop app from the binder's own tables.
- Completed renders append a `Warnings:` block when the engine degraded a directive target or clamped a value,
  so the agent can correct the script in the same conversation.

### Changed

- `src/guide.ts` and the README directive table are generated from `docs/contract/directives.json`
  (`npm run gen:guide`), and CI fails when they are stale. When the installed app's catalog differs from the
  guide, the extract result names the effects only one side knows, so an older app cannot be told to use a tag
  that fails the render.

### Fixed

- Session probing no longer reports "desktop app is not installed" when `/v1/health` answers slowly.
  Windows builds re-verify the license inside every health call (measured 1.5-1.7 s), which exceeded
  the previous 800 ms timeout and made every tool fail.
- Artifact delivery falls back to the MSIX package's `LocalCache` AppData copy: a packaged session
  advertises the logical `%APPDATA%` path, which an unpackaged client cannot read.

## [0.1.4] - 2026-12-12

### Fixed

- The release workflow waits for npm propagation before publishing to the MCP
  Registry, using the registry URL instead of a 60 s npm-view loop.

## [0.1.3] - 2026-12-12

### Added

- `mcpName` and `server.json` for the Official MCP Registry; the release workflow
  publishes with GitHub OIDC after npm.

## [0.1.2] - 2026-12-12

### Fixed

- Concurrent clients staging the same deck no longer collide on the inbox
  `<sha>.pptx.part` file. Each process uses a unique part name and keeps the
  first successful copy.

## [0.1.1] - 2026-12-12

### Changed

- Releases now publish with npm Trusted Publishing (OIDC). The GitHub Actions workflow no longer
  reads a long-lived `NPM_TOKEN`.

## [0.1.0] - 2026-12-12

### Added

- API v1 contract: health, voices, extract, render, render status, cancel and jobs.
- Four MCP tools: `list_voices`, `extract_ppt_script`, `render_ppt_video`, `check_render_status`.
- Session discovery across macOS/Windows, app wake-up, loopback bearer auth and `Origin` rejection.
- Container inbox/outbox staging with SHA-256, artifact delivery and collision suffixes.
- 1 s progress polling forwarded as `notifications/progress`; cancellation via
  `notifications/cancelled` → `POST /v1/render/{job_id}/cancel`.
- Render runs the same narration/effect stage as the desktop app: draft when no overrides are
  supplied, deterministic focus/reveal/transitions when they are.
- Graceful fallback to camera moves/transitions when element layers are unusable.
- Fake desktop engine for tests, contract fixtures and OpenAPI lint in CI.

### Known limitations

- macOS App Store and Windows MSIX packaged wake-up are not certified yet.
- Jobs live in the desktop process; restarting the app drops them (`E1102`).
- Linux is best-effort.

[0.1.5]: https://github.com/dqj1998/PPTRunner-mcp/releases/tag/v0.1.5
[0.1.4]: https://github.com/dqj1998/PPTRunner-mcp/releases/tag/v0.1.4
[0.1.3]: https://github.com/dqj1998/PPTRunner-mcp/releases/tag/v0.1.3
[0.1.2]: https://github.com/dqj1998/PPTRunner-mcp/releases/tag/v0.1.2
[0.1.1]: https://github.com/dqj1998/PPTRunner-mcp/releases/tag/v0.1.1
[0.1.0]: https://github.com/dqj1998/PPTRunner-mcp/releases/tag/v0.1.0
