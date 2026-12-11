# Contributing

## Development

```bash
npm ci
npm run typecheck
npm run lint:openapi
npm test
```

Node 20 or newer. Tests are `.mjs` and import the built `dist/*.js`; `npm test` builds first.
`docs/contract/fake-desktop.mjs` is the in-memory engine used by the tests — it must stay in sync
with `docs/contract/openapi.yaml`.

## Contract changes

`docs/contract/openapi.yaml`, `session.schema.json` and `errors.md` are frozen API v1. A change that
adds/removes a field, status or error code must:

1. update the contract and the fixtures;
2. update `test/contract.test.mjs` (and snapshots);
3. bump `api` in the desktop app only if the change is incompatible;
4. update `CHANGELOG.md`.

Do not add a fifth MCP tool without a product decision; cancellation is a protocol notification,
not a tool.

## Pull requests

- Keep changes focused; include a test for behaviour changes.
- Run `npm run typecheck && npm run lint:openapi && npm test`.
- Do not commit tokens, `session.json`, videos or local absolute paths.
- By contributing you agree your changes are licensed under Apache-2.0.
