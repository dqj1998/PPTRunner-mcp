# Error codes (API v1)

Every non-2xx response carries the envelope from `openapi.yaml`:

```json
{ "error": { "code": "E5002", "message": "...", "hint": "..." } }
```

`message` is a short English summary safe to show to an agent. It never contains the deck's
narration, the bearer token, or user directory paths that were not already in the request.

## Codes

| HTTP | Code | Meaning | Bridge behaviour |
|---|---|---|---|
| 400 | `E1001` | Invalid parameter | `isError: true`; echo the failing field path |
| 400 | `E1002` | Input path missing or not absolute | `isError: true`; tell the caller to pass an absolute path |
| 400 | `E1003` | Not a `.pptx`, corrupt file, or `source_sha256` mismatch | `isError: true` |
| 400 | `E1008` | Engine refused to write outside its outbox | `isError: true`; contract-level defect, log the diagnosis |
| 401 | `E1101` | Bearer token mismatch | Read `session.json` again and retry once. If it still fails, return restart guidance with `isError: false` |
| 403 | `E1107` | Request carried an `Origin` header | Treat as a local anomaly, `isError: true`, include diagnostics |
| 404 | `E1102` | Unknown job (including cancelling an unknown id) | `isError: false`; ask the user to start a new render |
| 413 | `E1105` | Referenced file exceeds 200 MB | `isError: true`; state the limit |
| 429 | `E1103` | Queue is full (one running + eight queued) | `isError: true`; include the current queue depth |
| 500 | `E5001` | Render failed | `isError: true`; include only the short error summary |
| 500 | `E5002` | Model or voice pack missing | `isError: false`; ask the user to open the app and download the pack |
| 503 | `E1106` | Engine is still starting | Keep polling until the wait budget is exhausted |

`E1104` (project lock) was removed in contract rev3: no reachable scenario existed. Do not reuse it.

## Cancellation is not an error

`POST /v1/render/{job_id}/cancel` returns `200` with `status: cancelled`, and
`GET /v1/render/{job_id}` reports `cancelled` without an `error` object. Cancelling a
terminal job is idempotent and returns its current status.

## Auth and origin precedence

1. An `Origin` header means `403 E1107` even when the token is valid.
2. Missing or wrong token means `401 E1101`.
3. `Host` must be `127.0.0.1:<port>` or `localhost:<port>`.
