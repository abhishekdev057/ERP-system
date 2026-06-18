# Nexora Cloudflare-First SaaS Architecture

Last updated: 2026-05-17

This document is the official Cloudflare-first deployment direction for Nexora by Sigma Fusion.

The goal is not "R2-only hosting". R2 is object storage, not an application runtime or relational database. The target is a Cloudflare-first SaaS architecture that uses the right Cloudflare product for each responsibility while preserving the current product behavior: institute management, PDF extraction, slide generation, Media Studio, RAG, whiteboard, social publishing, and admin/system visibility.

## 1. Executive Decision

Nexora should move toward a Cloudflare-first architecture with these core decisions:

- Main web surface: Cloudflare Workers with the OpenNext adapter for compatible Next.js pages and route handlers.
- Persistent files: Cloudflare R2 for all uploads, generated media, extracted images, slide previews, exports, book PDFs, avatars, logos, and student assets.
- Primary database: PostgreSQL remains the system of record in v1, connected from Workers through Cloudflare Hyperdrive.
- Heavy compute: Cloudflare Containers for Puppeteer, Sharp-heavy image processing, large PDF parsing, and long render/export jobs.
- Background processing: Cloudflare Queues and Workflows for PDF extraction, AI indexing, render jobs, media generation, and social publishing.
- RAG and AI: Vectorize for embeddings, AI Gateway for provider routing/observability, and Workers AI as an optional model provider where quality is sufficient.
- Stateful coordination: Durable Objects only where we need strong per-entity coordination, live session state, or concurrency locks.
- Security and delivery: Cloudflare WAF, Turnstile, DNS, CDN, R2 custom domains, logs, traces, analytics, and access controls around the whole platform.

This lets us use Cloudflare deeply without forcing a risky rewrite of the current Prisma/Postgres and Node-heavy PDF pipeline on day one.

## 2. Source References

Use the current Cloudflare documentation as the source of truth when implementing. Product limits, beta status, binding syntax, and compatibility flags can change.

- Next.js on Workers: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- R2 Object Storage: https://developers.cloudflare.com/r2/
- Hyperdrive: https://developers.cloudflare.com/hyperdrive/
- Containers: https://developers.cloudflare.com/containers/
- Browser Run: https://developers.cloudflare.com/browser-run/
- Queues: https://developers.cloudflare.com/queues/
- Workflows: https://developers.cloudflare.com/workflows/
- Durable Objects: https://developers.cloudflare.com/durable-objects/
- Workers KV: https://developers.cloudflare.com/kv/
- Vectorize: https://developers.cloudflare.com/vectorize/
- AI Gateway: https://developers.cloudflare.com/ai-gateway/
- Workers AI: https://developers.cloudflare.com/workers-ai/
- D1: https://developers.cloudflare.com/d1/
- Cloudflare Images: https://developers.cloudflare.com/images/
- Cloudflare Stream: https://developers.cloudflare.com/stream/
- Secrets Store: https://developers.cloudflare.com/secrets-store/
- Observability: https://developers.cloudflare.com/workers/observability/

## 3. Current Repo Constraints

The current app is a Next.js 14 App Router application with route handlers under `src/app/api/**`, Prisma, NextAuth, PostgreSQL, Puppeteer, Sharp, `pdf-parse`, `pdfkit`, `docx`, and local file storage.

Important existing constraints:

- Prisma schema uses PostgreSQL with `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
- NextAuth currently uses the Prisma adapter and Postgres-backed users/sessions/accounts.
- Uploaded files are stored under `public/uploads/**`.
- Extracted page images and diagrams are saved locally.
- Generated Media Studio images/videos are saved locally.
- Slide preview PDFs are stored in OS temp directories.
- `.nexora-cache/**` stores quota, social, and offline fallback JSON data locally.
- PDF rendering uses Puppeteer/local Chromium through `src/lib/server-browser.ts`.
- Image extraction and media processing use Sharp and local absolute file paths.

These constraints mean a direct "deploy everything into a Worker" migration is not safe. The migration must split edge-compatible app work from Node/Linux-heavy processing.

## 4. Target Topology

```mermaid
flowchart TD
    U[Browser / Mobile / Institute Admin] --> CF[Cloudflare DNS + WAF + CDN]
    CF --> W[web-worker: Next.js via OpenNext]
    W --> HD[Hyperdrive]
    HD --> PG[(Managed PostgreSQL)]
    W --> R2P[(R2 Public Assets)]
    W --> R2X[(R2 Private Assets)]
    W --> Q[Queues]
    Q --> WF[Workflows]
    WF --> RC[render-container]
    WF --> AIW[ai-worker]
    RC --> R2X
    RC --> PG
    AIW --> VG[Vectorize]
    AIW --> AIG[AI Gateway]
    AIG --> GEM[Gemini / OpenAI / Workers AI]
    W --> DO[Durable Objects]
    W --> KV[Workers KV]
    CF --> OBS[Logs / Traces / Analytics]
```

### Runtime Units

| Unit | Platform | Purpose |
| --- | --- | --- |
| `web-worker` | Workers + OpenNext | Main app shell, auth, dashboards, lightweight APIs, signed URLs, job creation, job status. |
| `render-container` | Cloudflare Containers | Puppeteer PDF generation, Sharp cropping/compression, large PDF parsing, DOCX/PDF export preparation. |
| `ai-worker` | Workers or Containers | RAG indexing, embeddings, AI orchestration, prompt routing, model retries/fallbacks. |
| `job-workflow` | Workflows + Queues | Durable multi-step jobs for extraction, rendering, generation, and publishing. |
| `realtime-coordinator` | Durable Objects | Concurrency locks, live job progress, optional whiteboard/chat state. |

## 5. Product Mapping

| Requirement | Cloudflare product | Decision |
| --- | --- | --- |
| Next.js app hosting | Workers + OpenNext | Use for compatible app/runtime after filesystem refactor. |
| Static assets | Workers assets / CDN | Keep build assets in OpenNext output. |
| Uploaded files | R2 | Move all persistent file writes to R2. |
| Private documents | Private R2 bucket | Serve through authenticated API or signed URLs. |
| Public media/logos | Public R2 bucket + custom domain | Cache through Cloudflare CDN. |
| PostgreSQL | Hyperdrive | Keep existing Postgres and Prisma in v1. |
| SQLite-native future | D1 | Future option only, not v1. |
| Long jobs | Queues | Decouple HTTP requests from work. |
| Multi-step jobs | Workflows | Durable extraction/render/index pipelines. |
| Heavy Node/Linux compute | Containers | Required for current Puppeteer and Sharp workloads. |
| Simple browser automation | Browser Run | Evaluate after render-container is stable. |
| Per-org/live state | Durable Objects | Use sparingly for coordination, not as main DB. |
| Config cache | Workers KV | Feature flags, public config, low-risk cache only. |
| Semantic RAG | Vectorize | Store embeddings and source IDs. |
| AI provider control | AI Gateway | Logging, retries, model routing, rate limits, cost visibility. |
| Image optimization | Cloudflare Images/Transformations | Thumbnails and responsive delivery. |
| Video delivery | Stream | Only when Media Studio video becomes a core workload. |
| Abuse protection | WAF + Turnstile | Protect auth, uploads, and public forms. |
| Observability | Workers Observability, Logs, Traces, Analytics | Feed admin system-status dashboard. |

## 6. Storage Architecture

### R2 Buckets

Use separate buckets per environment and visibility.

| Environment | Public bucket | Private bucket |
| --- | --- | --- |
| `dev` | `nexora-dev-public` | `nexora-dev-private` |
| `preview` | `nexora-preview-public` | `nexora-preview-private` |
| `production` | `nexora-prod-public` | `nexora-prod-private` |

Public bucket examples:

- Organization logos that are meant to display publicly.
- Generated marketing assets explicitly marked public.
- Public thumbnails.
- Shareable social media media files.

Private bucket examples:

- Source PDFs.
- Uploaded PDF page images.
- Extracted page images and diagrams.
- Student files and photos unless explicitly public.
- Book PDFs.
- Slide preview PDFs.
- Exported exam PDFs/DOCX files.
- Temporary render artifacts.

### Object Key Convention

Object keys must be deterministic, tenant scoped, and safe to migrate.

```text
orgs/{organizationId}/users/{userId}/avatars/{assetId}.{ext}
orgs/{organizationId}/logos/{assetId}.{ext}
orgs/{organizationId}/documents/{documentId}/source/{assetId}.{ext}
orgs/{organizationId}/documents/{documentId}/pages/{pageNumber}-{assetId}.{ext}
orgs/{organizationId}/documents/{documentId}/extractions/{assetId}.{ext}
orgs/{organizationId}/documents/{documentId}/exports/{exportId}.{ext}
orgs/{organizationId}/books/{bookId}/source/{assetId}.pdf
orgs/{organizationId}/media/generated/{mediaId}.{ext}
orgs/{organizationId}/students/{studentId}/assets/{assetId}.{ext}
orgs/{organizationId}/slides/previews/{previewId}.pdf
```

### File Reference Shape

Stored file references should stop being plain local paths. Use a stable object reference.

```ts
type StorageVisibility = "public" | "private";

type StorageObjectRef = {
  provider: "r2";
  bucket: string;
  key: string;
  contentType: string;
  visibility: StorageVisibility;
  sizeBytes?: number;
  checksumSha256?: string;
  publicUrl?: string;
  createdAt: string;
};
```

For compatibility during migration, APIs may temporarily accept both legacy local paths and new R2 object refs. New writes must use object refs.

### Storage Abstraction

Add a storage service before touching every route.

Required interface:

```ts
type PutObjectInput = {
  key: string;
  body: Buffer | Uint8Array | ReadableStream;
  contentType: string;
  visibility: StorageVisibility;
  metadata?: Record<string, string>;
};

type ObjectStorage = {
  putObject(input: PutObjectInput): Promise<StorageObjectRef>;
  getObject(ref: StorageObjectRef): Promise<ReadableStream | null>;
  readAsBuffer(ref: StorageObjectRef): Promise<Buffer>;
  deleteObject(ref: StorageObjectRef): Promise<void>;
  copyObject(source: StorageObjectRef, targetKey: string): Promise<StorageObjectRef>;
  getPublicUrl(ref: StorageObjectRef): string | null;
  getSignedUrl(ref: StorageObjectRef, options?: { expiresInSeconds?: number }): Promise<string>;
};
```

Initial implementation can support local filesystem and R2 behind the same interface:

- `local` adapter for development safety and migration tests.
- `r2` adapter for Cloudflare-first production.

## 7. Database Architecture

PostgreSQL remains the v1 source of truth.

Reasons:

- Prisma schema is already Postgres.
- NextAuth uses Prisma adapter.
- The app uses JSON workspace payloads, arrays, tenant relations, audit data, generated media records, and knowledge index state.
- A D1 migration would be a full data model and ORM rewrite.

Cloudflare approach:

- Managed Postgres may run on Neon, Supabase, Prisma Postgres, AWS RDS, Google Cloud SQL, or another Postgres-compatible provider.
- Cloudflare Hyperdrive provides the connection path from Workers to Postgres.
- Use pooled/runtime connection strings for app requests and direct/unpooled connection strings only for migrations.
- Keep Prisma migrations outside Worker runtime.

D1 is a future option only for isolated lightweight tables, not the primary SaaS database in v1.

## 8. Async Job Architecture

Long work must not run inside request/response handlers.

### Job Types

| Job type | Trigger | Worker |
| --- | --- | --- |
| `pdf.extract` | PDF/page upload | `render-container` |
| `pdf.normalize` | Extraction complete | `ai-worker` |
| `pdf.export` | Download PDF/DOCX | `render-container` |
| `slides.preview` | Generate preview | `render-container` |
| `media.generate` | Media Studio prompt | `ai-worker` or `render-container` |
| `rag.index` | Documents/media/books changed | `ai-worker` |
| `social.publish` | Scheduled campaign | `ai-worker` |
| `system.cleanup` | Scheduled TTL cleanup | Worker cron + R2 lifecycle |

### Job Flow

```mermaid
sequenceDiagram
    participant UI as Browser
    participant API as web-worker
    participant DB as Postgres
    participant Q as Queue
    participant WF as Workflow
    participant C as Container
    participant R2 as R2

    UI->>API: Start extraction/export/generation
    API->>DB: Create Job record
    API->>Q: Enqueue job id
    API-->>UI: Return job id immediately
    Q->>WF: Start durable workflow
    WF->>C: Run heavy step
    C->>R2: Read/write files
    C->>DB: Persist status/results
    UI->>API: Poll or subscribe to status
    API->>DB: Read latest job state
    API-->>UI: Progress/result URL
```

### Job State

Use Postgres for canonical job state:

- `id`
- `organizationId`
- `userId`
- `type`
- `status`
- `progress`
- `input`
- `output`
- `error`
- `attemptCount`
- `createdAt`
- `startedAt`
- `completedAt`

Use Durable Objects only for active progress fan-out and locks.

## 9. PDF, DOCX, and Image Rendering

Current rendering depends on local Chromium, Puppeteer, temporary HTML files, local fonts, local images, and Sharp.

Cloudflare-first v1 decision:

- Keep rendering in `render-container`.
- Container reads source files from R2.
- Container writes artifacts back to R2.
- Web Worker only starts jobs and serves signed result URLs.

Do not run current Puppeteer/Sharp pipeline directly inside Workers.

Browser Run evaluation:

- Use it later for simple HTML-to-PDF, screenshots, automated preview checks, or browser automation.
- Do not make it the v1 renderer until output fidelity matches the existing PDF engine.

Important rendering rules:

- Fonts and static template assets should be bundled into the render image or mirrored to R2.
- All image inputs should be fetched through storage refs.
- Temporary files inside Containers are allowed but must be treated as ephemeral.
- Final outputs must always be persisted to R2 before a job is marked complete.

## 10. AI and RAG Architecture

### AI Gateway

All model calls should pass through AI Gateway where supported.

Use it for:

- Request logging.
- Provider routing.
- Retries.
- Rate limits.
- Fallback policies.
- Cost visibility.
- Per-organization usage analytics.

### Vectorize

Use Vectorize for embeddings and semantic retrieval.

Canonical metadata remains in Postgres:

- organization ID
- source type
- source ID
- source title
- page/question/media references
- R2 object references
- text snippets
- permissions

Vectorize stores:

- embedding vector
- source ID
- organization ID
- lightweight filter metadata

### RAG Data Flow

```mermaid
flowchart LR
    SRC[PDFs / Books / Media / Org Profile] --> JOB[rag.index job]
    JOB --> CHUNK[Chunk and normalize]
    CHUNK --> EMB[Generate embeddings]
    EMB --> VEC[Vectorize]
    CHUNK --> PG[(Postgres metadata)]
    CHAT[Media/AI Assistant] --> QUERY[Query embedding]
    QUERY --> VEC
    VEC --> PG
    PG --> ANSWER[Grounded response with source refs]
```

## 11. Security Model

Default access model:

- Private files stay private.
- Public files must be explicitly classified as public.
- Users access private R2 files through authenticated API routes or short-lived signed URLs.
- Organization isolation is enforced in Postgres queries and object key prefixes.
- R2 object keys must include `organizationId` for tenant boundaries.
- Secrets are stored in Cloudflare secrets or Secrets Store, not in R2.
- Social OAuth tokens are stored encrypted in Postgres.
- Admin routes remain role-gated.

Cloudflare controls:

- WAF for public app routes and APIs.
- Turnstile for auth/signup/contact or abuse-sensitive forms.
- Rate limiting for uploads, AI prompts, exports, and social actions.
- Bot protection for public endpoints.
- Zero Trust/Tunnel for private admin or internal-only services if needed.

## 12. Observability and Admin System Status

The admin system-status dashboard should evolve from local machine metrics to Cloudflare platform metrics.

Track:

- Worker request count, latency, errors, CPU time, and exceptions.
- Queue depth, retry count, dead-letter count, and oldest message age.
- Workflow success/failure/duration.
- Container cold starts, active instances, memory/CPU, failed jobs, and render duration.
- R2 storage usage, object counts, failed reads/writes, and hot prefixes.
- Hyperdrive query latency, connection health, and database errors.
- AI Gateway usage by provider/model/org/user.
- Vectorize query count, latency, and indexing failures.
- RAG source freshness by organization.
- Per-tenant storage, AI, render, and export consumption.

Expose an admin view with:

- Overall health.
- Per-service status.
- Current bottleneck.
- Last failed jobs.
- Resource usage by organization.
- Suggested action, such as "render queue high", "AI errors rising", or "database latency high".

## 13. Migration Phases

### Phase 1: Storage Foundation

- Add storage abstraction.
- Add R2 adapter.
- Add local adapter for development.
- Add object ref types.
- Route all new uploads through storage service.
- Keep legacy local path read fallback.

Success criteria:

- New avatars, logos, PDF pages, books, diagrams, generated media, and student assets can be saved to R2.
- Existing local files still load during migration.

### Phase 2: File Migration

- Upload existing `public/uploads/**` files to R2.
- Backfill database references where possible.
- Add compatibility helpers for legacy `/uploads/...` URLs.
- Move slide preview storage to R2.
- Move exported PDF/DOCX artifacts to R2.

Success criteria:

- App can restart or run as a second instance and still load all persisted files.
- No feature depends on local `public/uploads` for newly created data.

### Phase 3: Async Job Layer

- Add job records.
- Add Queue producers from current long-running routes.
- Add Workflow orchestration for extraction/render/index.
- Return job IDs immediately from heavy operations.
- Add progress polling and admin job status.

Success criteria:

- Large PDF extraction and 3500-question exports no longer hold a single HTTP request open.
- Failed jobs retry or show actionable errors.

### Phase 4: Render Container

- Package Puppeteer, fonts, Sharp, PDF parsing, and render scripts into `render-container`.
- Container reads inputs from R2 and writes outputs to R2.
- Web Worker starts render jobs and returns signed URLs.

Success criteria:

- PDF generation, exam export, slide preview, and extraction rendering work without local app filesystem dependency.
- Concurrent renders do not take down the web runtime.

### Phase 5: Cloudflare Worker Web Runtime

- Add OpenNext adapter.
- Add Wrangler config with environment bindings.
- Enable `nodejs_compat`.
- Move only compatible routes into Worker runtime.
- Keep heavy routes delegated to Queue/Container.
- Validate auth/session/database through Hyperdrive.

Success criteria:

- Core app loads on Cloudflare preview.
- Auth, dashboards, document listing, Media Studio shell, and admin pages work against Postgres and R2.

### Phase 6: RAG and AI Migration

- Route AI calls through AI Gateway.
- Move embeddings to Vectorize.
- Keep source metadata in Postgres.
- Reindex documents, books, generated media, and organization context.

Success criteria:

- RAG retrieves accurate organization-scoped sources.
- AI usage is visible by org/user/model.

### Phase 7: Observability and Hardening

- Add Cloudflare metrics to admin dashboard.
- Add queue dead-letter visibility.
- Add R2 lifecycle cleanup for temporary artifacts.
- Add rate limits and WAF rules.
- Add backup/restore process for Postgres and R2.

Success criteria:

- System admin can see where compute, storage, AI, and queue usage is going.
- Production failures are diagnosable without SSHing into a single server.

## 14. Environment and Binding Plan

Every environment must have isolated resources.

| Binding | Dev | Preview | Production |
| --- | --- | --- | --- |
| Public R2 | `NEXORA_DEV_PUBLIC` | `NEXORA_PREVIEW_PUBLIC` | `NEXORA_PROD_PUBLIC` |
| Private R2 | `NEXORA_DEV_PRIVATE` | `NEXORA_PREVIEW_PRIVATE` | `NEXORA_PROD_PRIVATE` |
| Hyperdrive | `NEXORA_DEV_DB` | `NEXORA_PREVIEW_DB` | `NEXORA_PROD_DB` |
| Queue | `nexora-dev-jobs` | `nexora-preview-jobs` | `nexora-prod-jobs` |
| Vectorize | `nexora-dev-rag` | `nexora-preview-rag` | `nexora-prod-rag` |
| AI Gateway | `nexora-dev-ai` | `nexora-preview-ai` | `nexora-prod-ai` |

Required secret groups:

- Auth secrets: NextAuth secret, OAuth credentials.
- Database credentials: direct migration URL and Hyperdrive config.
- AI credentials: Gemini/OpenAI/provider keys.
- Social credentials: YouTube, Telegram, WhatsApp, X, Facebook.
- Storage credentials only where needed outside native Worker bindings.

## 15. Local Development Strategy

Development should stay easy.

- Continue supporting `npm run dev` for normal UI development.
- Use local storage adapter by default when R2 bindings are not present.
- Add Cloudflare preview commands once OpenNext is introduced.
- Use `wrangler dev`/OpenNext preview for runtime compatibility testing.
- Keep Postgres local or managed dev database.
- Provide `.env.example` entries for Cloudflare resource names and public URLs.

## 16. Acceptance Test Plan

### Storage

- Upload avatar, logo, PDF page, diagram, book PDF, generated media, and student asset.
- Confirm each new file is stored in R2 and referenced by object ref.
- Restart the app and verify assets still load.
- Run a second app instance and verify no local file dependency exists.

### PDF and Export

- Generate slide preview and download PDF.
- Export a large exam PDF/DOCX.
- Confirm the request returns a job ID quickly.
- Confirm final artifact is stored in private R2.
- Confirm download requires auth or signed URL.

### AI and RAG

- Index organization profile, books, PDFs, extracted questions, and generated media.
- Query the assistant and confirm sources are organization-scoped.
- Confirm AI Gateway records model usage and failures.

### Runtime

- Deploy Cloudflare preview.
- Validate auth, sessions, dashboard, document listing, Media Studio shell, upload flow, and admin pages.
- Confirm heavy jobs are delegated to Queue/Workflow/Container.

### Security

- Try accessing private R2 objects without auth.
- Try cross-organization object access.
- Verify public assets only include objects intentionally marked public.

### Observability

- Trigger successful and failed jobs.
- Confirm dashboard shows queue state, workflow status, R2 health, AI usage, database health, and render failures.

## 17. Non-Goals for v1

- Do not rewrite the whole app to D1.
- Do not move current Puppeteer/Sharp PDF rendering directly into Workers.
- Do not store secrets or OAuth tokens in R2.
- Do not make all uploaded files public for convenience.
- Do not remove Postgres until the schema and auth model are intentionally redesigned.
- Do not block Cloudflare migration on Browser Run unless it proves output parity with the existing renderer.

## 18. Final Recommendation

The right production path is:

1. Build the storage abstraction and move persistent files to R2.
2. Move long-running work to Queue/Workflow jobs.
3. Put Puppeteer/Sharp/PDF work into a render container.
4. Keep Postgres with Hyperdrive.
5. Deploy the compatible app shell to Workers/OpenNext.
6. Move RAG to Vectorize and AI calls through AI Gateway.
7. Add Cloudflare observability to the system admin dashboard.

This gives Nexora a real Cloudflare-first SaaS architecture without pretending that object storage alone can replace compute, database, queues, AI routing, or render workers.
