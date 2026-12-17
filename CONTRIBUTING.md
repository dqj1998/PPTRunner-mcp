# Contributing

## Development

```bash
npm ci
npm run typecheck
npm run lint:openapi
npm test
```

Node 20 or newer; `.nvmrc` pins 22 for local development (`nvm use`), while CI covers 20 and 22 and
the release job runs 24. Newer Redocly CLI needs Node 20+, so `npm run lint:openapi` fails on an older
local Node even when the contract is valid. Tests are `.mjs` and import the built `dist/*.js`;
`npm test` builds first.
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

## The generated directive guide

`src/guide.ts` and the README table are generated from `docs/contract/directives.json`, which the desktop
repository produces from the binder's own tables:

```bash
# in PPTRunnerApp
cargo run -p pptr-binder --example directives > docs/contract/directives.json
# here
cp ../PPTRunnerApp/docs/contract/directives.json docs/contract/directives.json
npm run gen:guide      # or npm run check:guide to verify
```

Never edit `src/guide.ts` by hand. A tag the fixture adds must get a `DESCRIPTIONS` entry in
`scripts/gen-guide.mjs`; the generator fails loudly instead of emitting an undocumented line.

## Pull requests

- Keep changes focused; include a test for behaviour changes.
- Run `npm run typecheck && npm run lint:openapi && npm test`.
- Do not commit tokens, `session.json`, videos or local absolute paths.
- By contributing you agree your changes are licensed under Apache-2.0.
