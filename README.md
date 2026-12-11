# PPTRunner MCP

Local MCP bridge for [PPTRunner](https://pptrunner.com/): turn `.pptx` files into narrated MP4
videos without leaving the machine.

Status: **P0 contract frozen (2026-12-11)**. The HTTP contract and the repository skeleton are in
place; the bridge implementation lands in P2 and the desktop-side `crates/localapi` in P1.

## Contract

- [`docs/contract/openapi.yaml`](docs/contract/openapi.yaml) — API v1 (health, voices, extract,
  render, status, cancel, jobs)
- [`docs/contract/session.schema.json`](docs/contract/session.schema.json) — `session.json`
- [`docs/contract/errors.md`](docs/contract/errors.md) — stable error codes
- [`docs/contract/fake-desktop.mjs`](docs/contract/fake-desktop.mjs) — in-memory engine for tests

## Development

```bash
npm ci
npm run typecheck
npm run lint:openapi
npm test
```

Node 20 or newer. The package is published as `@pptrunner/mcp` (Apache-2.0).
