# StudioPilot AI — Architecture

## System Overview

StudioPilot AI uses a **strictly separated client–server architecture** so `FAL_KEY` and all fal.ai SDK credentials remain exclusively on the Node.js backend.

```mermaid
flowchart LR
  UI["React 19 + Vite UI"] -->|"REST / SSE (/api/*)"| API["Express Backend (:3001)"]
  API -->|"/api/agent/*"| AgentSvc["FalAgentService (fal.agent)"]
  API -->|"/api/models/*"| ModelSvc["FalModelService (fal.subscribe)"]
  API -->|"/api/uploads"| StorageSvc["fal.storage.upload()"]
  AgentSvc -->|"Server-side FAL_KEY"| FalCloud["fal.ai Platform"]
  ModelSvc -->|"Server-side FAL_KEY"| FalCloud
  StorageSvc -->|"Server-side FAL_KEY"| FalCloud
```

---

## Key Architectural Boundaries

1. **Dual-Mode Execution (Explicit User Choice):**
   - `Agent SDK` (`POST /api/agent/stream`): Calls `createFalClient().agent.stream()`, preserving `falConversationId` for multi-turn memory and handling `pending_inputs` via `POST /api/agent/answer` → `agent.responses.answer()`.
   - `Standard API` (`POST /api/models/stream`): Calls `createFalClient().subscribe('fal-ai/flux/schnell', ...)` with `onEnqueue` and `onQueueUpdate` SSE progress events.
   - The two modes are **never silently interchanged**; errors (such as missing `AGENT` preset permissions or exhausted credits) are surfaced transparently with `ApiError.body.detail`.

2. **Secure Reference Uploads:**
   - Files are uploaded via `multipart/form-data` to `POST /api/uploads` (`multer` memory storage, `25 MB` limit, image/video MIME allowlist).
   - The backend uploads the `Blob` to fal storage (`fal.storage.upload()`), stores the resulting URL in an in-memory server map keyed by an opaque `att_<uuid>`, and returns only the ID to the frontend.
   - Client requests never supply raw external URLs to the agent.

3. **Streaming & Cancellation:**
   - Both `/api/agent/stream` and `/api/models/stream` use Server-Sent Events (`snapshot`, `done`, `error`).
   - Client disconnects are detected via `res.on('close', ...)` (checking `!res.writableEnded`) to abort in-flight requests cleanly, paired with `POST /api/agent/cancel` for explicit user cancellation.

4. **Production Deployment:**
   - `npm run build` compiles the frontend to `dist/`.
   - `npm start` (`NODE_ENV=production`) serves both `/api/*` and the static `dist/` SPA from a single Express process.
