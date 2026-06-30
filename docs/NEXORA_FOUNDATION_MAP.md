# Nexora Foundation Map

Last updated: 2026-06-28

This is the short source-of-truth for what Nexora has, where it lives, and how the role, application, API, and storage foundations fit together.

## 1. Product shape

Nexora is one multi-tenant platform with multiple role-specific surfaces and multiple applications. It is not three separate authentication systems.

```text
One account
  -> one security role: SYSTEM_ADMIN | ORG_ADMIN | MEMBER
  -> optional organization
  -> optional member persona
  -> granted application IDs
  -> role/persona landing page
```

Member personas currently supported by the shared access model:

- Student
- Teacher
- Parent / guardian
- Helper / support
- Staff
- Coordinator
- Content creator
- Driver / transport
- Other member

Personas personalize the member experience. They do not bypass role or tool permissions.

## 2. What exists and where

| Foundation | Current implementation | Primary location |
| --- | --- | --- |
| Web application | Next.js 14 App Router + React 18 | `src/app/**` |
| Authentication | NextAuth, Google invite login, organization credentials | `src/lib/auth.ts`, `src/app/api/auth/**` |
| Role routing | System admin, organization admin, member, onboarding gates | `src/middleware.ts`, `src/lib/access-control.ts` |
| Member personas | Student, teacher, parent, helper, staff, coordinator, creator, driver, other | `src/lib/access-control.ts`, `src/app/onboarding/member/page.tsx` |
| Tenant model | Organization-scoped users, documents, books, media, students | `prisma/schema.prisma` |
| Application catalog | Live, beta, and planned software/apps/devices | `src/lib/tool-registry.ts` |
| API authorization | Session, system-admin, and application-access guards | `src/lib/api-auth.ts` |
| Member application manifest | Account, landing page, persona, and granted applications | `GET /api/access/manifest` |
| Portable object storage | Local development + S3-compatible production adapter | `src/lib/storage/**` |
| Direct upload tickets | Authenticated presigned PUT URLs | `POST /api/storage/presign` |
| Database | PostgreSQL through Prisma | `prisma/schema.prisma`, `src/lib/prisma.ts` |
| UI system | Tailwind plus shared CSS/components | `src/app/globals.css`, `src/components/ui/**` |

## 3. Login and landing pages

| Login selection | Stored role required | Landing | Onboarding |
| --- | --- | --- | --- |
| System admin | `SYSTEM_ADMIN` | `/admin/dashboard` | Skipped |
| Organization admin | `ORG_ADMIN` | `/org` | `/onboarding/org` |
| Member | `MEMBER` | `/member` | `/onboarding/member` |

The login selector does not grant a role. Credentials are checked against the stored account role, while Google remains invite-only. This prevents a member from selecting “System admin” to gain access.

The member landing page sorts assigned applications using persona-specific priorities. The final permission decision still comes from the organization/member `allowedTools` intersection.

## 4. Existing application surfaces

### Platform and organization control

- `/admin/dashboard` — system health and platform statistics
- `/admin/workspaces` — organizations and application access
- `/admin/users` — platform users and account roles
- `/org` — organization overview
- `/org/profile` — institution profile and AI context
- `/org/members` — member creation and access management
- `/org/tools` — organization application access
- `/member` — persona-aware member home

### Academic and content applications

- `/content-studio` — application hub
- `/content-studio/extractor` — PDF/question extraction workspace
- `/content-studio/slides` and `/content-studio/slides/editor` — slides
- `/content-studio/slides/visualize` — generated visualizations
- `/books` and `/books/[id]` — document library and reader
- `/whiteboard` — teaching/annotation workspace
- `/generate`, `/image-to-pdf`, `/history` — generation and history utilities

### People and operations applications

- `/content-studio/students` — student records, fees, assets, and conversations
- `/content-studio/members` — staff/member workspace
- `/operations/classes` — classes and batches
- `/operations/omr` — OMR evaluation
- `/operations/attendance` — attendance
- `/operations/transport` — routes and vehicles
- `/operations/timetable` — timetable and substitution
- `/operations/tasks` — tasks and follow-ups
- `/operations/documents` — operations document library

### Media and communication applications

- `/content-studio/media` — media generation
- `/content-studio/media/gallery` — generated asset gallery
- `/content-studio/media/scheduler` — media schedule
- `/content-studio/youtube`, `/youtube/comments`, `/youtube/polls`
- `/content-studio/whatsapp`
- `/content-studio/telegram`
- `/content-studio/facebook`, `/instagram`, `/x`

The application registry currently describes 6 live applications, 6 beta applications, and 7 planned virtual/hardware applications. The planned group includes teacher, parent/school, streaming, smart-board, call-analysis, OMR-scanner, and robotics surfaces.

## 5. Existing API families

| API family | Purpose |
| --- | --- |
| `/api/auth/**` | NextAuth providers and session lifecycle |
| `/api/me`, `/api/access/manifest` | Current account and application bootstrap |
| `/api/admin/**` | Platform statistics and system status |
| `/api/org/**`, `/api/members/**` | Organization profile, members, and access |
| `/api/students/**` | Student records, fees, assets, conversations |
| `/api/documents/**` | Workspace save, assign, extract, and lifecycle |
| `/api/books/**` | Book upload, search, reader, and prepared sets |
| `/api/content-studio/**` | Media, slides, visualization, scheduling, assistants |
| `/api/uploads/**` | Existing server-proxy upload compatibility routes |
| `/api/storage/presign` | New direct-to-bucket upload tickets |
| `/api/whatsapp/**`, `/api/telegram/**`, `/api/youtube/**`, `/api/social/**` | Communication and publishing integrations |
| `/api/whiteboard/**` | Whiteboard snapshots |

`GET /api/access/manifest` is the preferred bootstrap endpoint for future teacher, student, parent, helper, mobile, or desktop clients. It keeps role/persona/application decisions in one shared contract.

## 6. Storage and serverless direction

S3 is storage, not the application runtime or database. The portable target is:

```text
Web / mobile / desktop clients
  -> serverless or edge Next.js/API runtime
  -> managed PostgreSQL
  -> S3-compatible object storage
  -> queue/workers for PDF, AI, media, and publishing jobs
```

The object-storage adapter supports:

- `local` provider for development compatibility
- `s3` provider for AWS S3, Cloudflare R2, MinIO, or another S3-compatible service
- public and private buckets
- tenant/user-scoped keys
- server-side object writes
- presigned direct uploads
- presigned private downloads

Production configuration:

```bash
OBJECT_STORAGE_PROVIDER=s3
S3_ENDPOINT=https://<provider-endpoint>       # omit for AWS S3
S3_REGION=<region-or-auto>
S3_ACCESS_KEY_ID=<secret>
S3_SECRET_ACCESS_KEY=<secret>
S3_SESSION_TOKEN=<optional-temporary-credential-token>
S3_PUBLIC_BUCKET=nexora-production-public
S3_PRIVATE_BUCKET=nexora-production-private
S3_PUBLIC_BASE_URL=https://assets.example.com
S3_FORCE_PATH_STYLE=true                       # recommended for R2/MinIO custom endpoints
```

Avatar and organization-logo proxy routes now write through this adapter. Existing books, extracted diagrams, generated media, previews, and temporary processing paths still need to be migrated in bounded slices because several PDF/Sharp/Puppeteer paths require local scratch files while processing.

## 7. Application delivery model

Do not fork the business logic for each application. Build multiple clients over shared APIs:

| Client | Shared foundation | Specialized surface |
| --- | --- | --- |
| System console | Auth, manifest, admin APIs | Organizations, accounts, global services |
| Organization console | Auth, manifest, org APIs | People, permissions, tools, operations |
| Teacher app | Auth, manifest, classes/content APIs | Timetable, attendance, content, tasks |
| Student app | Auth, manifest, learning APIs | Books, schedule, assignments, progress |
| Parent app | Auth, manifest, student/transport APIs | Attendance, transport, notices, progress |
| Helper/staff app | Auth, manifest, operations APIs | Assigned tasks, attendance, support workflows |
| Smart-board/desktop app | Device identity + manifest | Whiteboard, recording, classroom controls |

## 8. Next foundation slices

Recommended coding order after this slice:

1. Add upload finalization records and private download authorization.
2. Move books and student assets to the storage adapter.
3. Move generated media, extracted diagrams, and slide previews.
4. Introduce a job table and queue contract for extraction/render/media work.
5. Add teacher, student, parent, and helper API summaries behind the shared manifest.
6. Build the corresponding role-specific application pages or mobile clients.

This keeps the product portable: deployments can change runtime, database host, or S3-compatible provider without rewriting login, permissions, application discovery, or object naming.
