# HTTP API

All API routes use `export const runtime = "nodejs"` so they can access SQLite and the filesystem.

## Resumes

### `PATCH /api/resumes/[id]`

Save a full resume (title, template, all nodes).

- **Body**: `ResumeSaveInput` (Zod: `resumeSaveSchema`)
- **Response**: `ResumeWithNodes`

### `DELETE /api/resumes/[id]`

Delete a resume (nodes cascade).

- **Response**: `{ ok: true }`

## AI

### `POST /api/ai`

Streaming resume assistant powered by LangGraph. See [ai.md](./ai.md).

- **Body**: `resumeId`, `mode`, `message`, `resumeSnapshot`, optional `action`, `plan`, `locale`, `selectedNodeId`, `messages`
- **Response**: NDJSON stream of assistant events (`run_started`, `text_delta`, `plan_ready`, `proposal_ready`, …)
- **Errors before stream**: 404 if resume missing; 400 for invalid body / missing plan on execute

### `POST /api/ai/confirm`

Confirm or reject a pending patch proposal.

- **Body**: `resumeId`, `proposalId`, `decision` (`confirm` \| `reject`), `resumeSnapshot`, optional `locale`
- **Response**: `{ ok, decision, resume?, session?, artifactId?, commitHash? }` (`session.canUndo` is true after a successful confirm)
- **409**: snapshot or resume version conflict
- Dual-writes AI change artifacts under the workspace (`ai/artifacts/`); on confirm also writes `ai/changes/<id>.md` and associates the workspace commit hash when available

### `POST /api/ai/undo`

Restore the resume to the snapshot saved just before the last confirmed AI apply (one-shot).

- **Body**: `resumeId`, optional `locale`, optional `expectedUpdatedAt`
- **Response**: `{ ok, resume, session }` (`session.canRedo` is true after a successful undo)
- **404**: no undo snapshot
- **409**: resume version conflict
- Marks the latest applied AI change artifact as `undone` when present

### `POST /api/ai/redo`

Restore the resume to the snapshot saved just before the last undo (one-shot), for accidental undos.

- **Body**: `resumeId`, optional `locale`, optional `expectedUpdatedAt`
- **Response**: `{ ok, resume, session }` (`session.canUndo` is true again after a successful redo)
- **404**: no redo snapshot
- **409**: resume version conflict

### `GET /api/ai/artifacts?resumeId=&artifactId=`

List AI change artifacts for a resume, or fetch one artifact with before/after diffs.

- **List response**: `{ artifacts: [{ id, status, message, shortCommitHash, … }] }`
- **Detail** (`artifactId` set): `{ artifact, diffs }`

**Workspace status:** `GET /api/workspace/status` returns `{ clean, headSha,
shortHash, dirtyFileCount }`. See [workspace.md](./workspace.md).

See also [ai.md](./ai.md) for the assistant protocol and change-artifact model.

### `GET /api/ai/chat?resumeId=&locale=`

Load persisted assistant session for a resume.

### `PUT /api/ai/chat`

Lightweight session sync (mode / pending plan selection). Server remains authoritative for messages after agent runs.

- Optional `expectedSessionVersion` for optimistic concurrency (`409` on conflict)

### `GET /api/ai/skills`

List assistant skills available to the resume assistant.

- **Response**: `{ enabled, skills: [{ name, description, source }] }`
- Filesystem paths and full skill instructions are not exposed to the browser.
- The Settings page (`/settings`) consumes this endpoint (or equivalent server-side listing) to show skill names and descriptions.

## Workspace

### `GET /api/workspace/status`

Git cleanliness for the document workspace.

- **Response**: `{ clean, headSha, shortHash, dirtyFileCount }`
- See [workspace.md](./workspace.md)

## Job fit

### `POST /api/job-match`

Score resume against a JD. See [job-match.md](./job-match.md).

- **Body**: `jobDescriptionId`, `resumeId`, optional `locale`
- **Response**: `{ result: { score, summary, strengths, gaps, suggestions } }`

## Settings (Electron)

### `PUT /api/settings/ai`

Electron only. Updates AI variables in `~/.resume-pro/.env`.

- **Body**: `aiApiUrl`, `aiApiKey`, `aiApiModel`, optional `aiSummaryModel`
- Restart is usually required for the main process to reload env

Implementation: `src/app/api/settings/ai/route.ts` → `updateElectronAiConfig`.

## MCP

### `GET` / `POST` / `DELETE /api/mcp`

Streamable HTTP MCP server for resume tools: `list_resumes`, `get_resume`, `save_resume`, `list_resume_templates`, and `export_resume_pdf`. `save_resume` uses the same full-resume validation as `PATCH /api/resumes/[id]`. `export_resume_pdf` requires `templateId` from `list_resume_templates` and prints that style with headless Chrome (`CHROME_PATH` optional).

When `MCP_TOKEN` is unset, only loopback clients are accepted. When it is set, every request needs `Authorization: Bearer <MCP_TOKEN>`. A failed check is **401** and does not open a session.

Next.js devtools use the built-in `/_next/mcp` endpoint through root `.mcp.json`. That config does not register this resume server.

## Missing AI configuration

When `AI_API_KEY` is unset, `/api/ai` returns a short NDJSON stream with a localized not-configured message (not 5xx). `/api/job-match` returns **200** with a localized `message`. The UI prompts the user to configure AI.
