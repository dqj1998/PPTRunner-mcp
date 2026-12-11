# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 0.1.x | Yes |

## Reporting a vulnerability

Email **hello@pptrunner.com** with a description, reproduction steps and the affected version.
Do not open a public issue for an unpatched vulnerability. We aim to acknowledge within 3 business
days.

## Threat model

`@pptrunner/mcp` is a local bridge between an MCP client and the PPTRunner desktop app.

| Asset | Protection |
|---|---|
| Local HTTP API | Binds `127.0.0.1` only, random port, 64-hex bearer token, constant-time compare |
| Session file | Atomic write; Unix directory `0700`, file `0600`; removed on graceful exit |
| Browser pages | Any request with an `Origin` header is rejected with `403`, even with a valid token |
| Deck and narration | Never leaves the machine; the bridge has no outbound network calls |
| Artifacts | The engine writes only inside its outbox; the bridge copies to the requested path |
| Token leakage | Never logged; diagnostics mask it |

Out of scope for this package:

- A compromised local user account (it can read the session file).
- A malicious MCP client that the user deliberately configured.
- Vulnerabilities inside the proprietary PPTRunner engine; report those through the same address.

## What the bridge never does

- No analytics, crash upload or remote logging.
- No arbitrary command execution from tool arguments.
- No browser/HTTP server exposed beyond loopback.
