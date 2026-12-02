# MCP server design

Date: 2026-12-02

## Goal

Expose two separate MCP surfaces:

1. Next.js devtools, for coding agents inspecting the running dev server.
2. A resume MCP server on the app, for listing, reading, and saving resumes.

## Architecture

- Resume endpoint: `GET`, `POST`, and `DELETE /api/mcp`, with `runtime = "nodejs"`.
- Transport: Streamable HTTP from `@modelcontextprotocol/sdk`. `POST` carries JSON-RPC, `GET` is the server notification stream, and `DELETE` ends the session.
- Route file: `src/app/api/mcp/route.ts`. It authenticates the request and hands the body to the SDK. It does not implement resume logic.
- Tool implementations live in `src/lib/mcp/` and call the same resume read/write functions the HTTP API already uses. There is no second store.
- Devtools stay on the built-in `/_next/mcp` endpoint. A root `.mcp.json` starts `next-devtools-mcp` for that endpoint only. It does not register the resume server.

## Tools

| Tool | Input | Result |
|------|--------|--------|
| `list_resumes` | none | id, title, updated time |
| `get_resume` | resume id | title, template, all nodes |
| `save_resume` | full resume payload | saved resume after the existing save validation |
| `list_resume_templates` | none | id, name, description, paper for each built-in template |
| `export_resume_pdf` | resume id, `templateId`, optional `fontPreset` | filename, file path, and base64 PDF rendered in that template |

`save_resume` sends the full node array through the current save path. Job-match scoring is not an MCP tool.

`export_resume_pdf` rejects an unknown `templateId` and does not fall back to another style. It prints the existing download page with headless Chrome. `CHROME_PATH` overrides Chrome discovery.

## Authentication

- When `MCP_TOKEN` is unset, accept only loopback clients. Any other client receives HTTP 401 and no session is created.
- When `MCP_TOKEN` is set, every request must send `Authorization: Bearer <MCP_TOKEN>`. A missing or wrong token receives HTTP 401 and no session is created.
- The token is never returned by a tool or written into logs.

## Errors

- Unknown resume: MCP tool error with the same meaning as the current HTTP 404.
- `save_resume` validation failure: MCP tool error naming the invalid field. Nothing is written.
- Save version conflict: MCP tool error including the current update time so the client can `get_resume` and retry.
- Streamable HTTP method or `Accept` mismatch: HTTP 405 or 406. These are transport responses, not tool results.

## Testing

- Unit-test the token switch: with `MCP_TOKEN` unset, reject a non-loopback client; with it set, require the Bearer token; a wrong token is HTTP 401.
- Unit-test the three tools against fake resume functions: success, missing resume, and save validation failure.
- Do not boot the Next.js server in these tests. Do not test `next-devtools-mcp` itself.

## Out of scope

- stdio transport and a standalone MCP process
- Job-match scoring
- AI chat, patch proposals, undo, or redo
- Registering the resume endpoint inside `.mcp.json`
