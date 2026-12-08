# VibeJournal

VibeJournal is a private mood journal built with Next.js and TypeScript. It combines daily reflections, structured mood and context tracking, personal analytics, optional AI reflections, and music suggestions in a calm, responsive interface.

The core application is implemented, including offline journal mutations, server-side content encryption, account privacy controls, and automated tests. Production rollout still requires deployment configuration and the follow-ups listed below.

## Features

- **Accounts:** registration, login/logout, revocable sessions, optional Google sign-in, and account settings. Email/password changes require current-password verification for password accounts and are rate-limited; successful changes revoke sessions and reset tokens.
- **Journaling:** create, view, edit, and delete entries with an accessible 1–10 mood selector, title, content, energy, sleep, exercise, social score, and tags. History uses cursor pagination; edits detect stale versions.
- **Dashboard:** today's check-in, weekly mood/energy summaries, a seven-day mood trend, and recent entries.
- **Analytics:** 7/30/90-day mood trends, sleep and exercise comparisons, tag frequency, and conservative personal insights with sample sizes and missing-data states.
- **Optional AI:** explicitly opted-in journal analysis with validated structured output, themes, emotions, and a reflection prompt. Weekly reflections use compact structured summaries rather than a week of raw journal text. The current server-only adapter uses Anthropic.
- **Music:** rule-based recommendations for match, uplift, calm, or focus, with genre, language, and explicit-content preferences. The current catalog provider is iTunes; criteria are provider-neutral.
- **Offline support:** Dexie/IndexedDB drafts, locally queued create/update/delete operations, stable IDs, idempotent replay, visible sync status, and conflict resolution.
- **Privacy and usability:** documented JSON data export, account deletion with re-authentication, privacy-conscious audit events, application-wide light/dark themes, and accessible forms, dialogs, navigation, and chart alternatives.

## Stack and architecture

| Area                  | Implementation                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------- |
| Application           | Next.js App Router, React, strict TypeScript                                             |
| UI                    | Tailwind CSS, CSS Modules, CSS variables, Lucide icons                                   |
| Forms and data        | Zod, React Hook Form, TanStack Query, Recharts                                           |
| Persistence           | PostgreSQL, Prisma, Dexie/IndexedDB                                                      |
| Authentication        | Auth.js, scrypt password hashing, server-backed session revocation                       |
| Encryption            | Authenticated application-level encryption; secret key or optional AWS KMS in production |
| Optional acceleration | Redis analytics caching and rate-limit denial caching                                    |
| Quality               | ESLint, Stylelint, Prettier, Vitest, React Testing Library, Playwright                   |

```text
src/
  app/             Routes, layouts, and composition
  features/        Domain UI, shared schemas, and client behavior
  server/          Auth, repositories, services, encryption, and observability
  components/ui/   Reusable UI primitives
  lib/             Generic helpers
prisma/            Schema and committed migrations
tests/            Unit, UI, integration, and browser tests
docs/             Architecture, operations, API contracts, and reviews
```

Canonical pages include `/dashboard`, `/journal`, `/journal/new`, `/journal/[id]`, `/journal/[id]/edit`, `/analytics`, and `/music`. Settings currently live at `/dashboard#profile`; portions of the older client shell and compatibility APIs remain. See [architecture](docs/architecture.md) and the [engineering review](docs/engineering-review.md).

## Local setup

Use Node.js 22 (the CI version), npm, and Docker Desktop or Docker Engine with Compose v2. Next.js runs locally; Compose runs PostgreSQL and Redis.

For a **new checkout**:

```bash
npm ci
cp .env.example .env
openssl rand -base64 48
openssl rand -base64 32
```

Set `AUTH_SECRET` in `.env` to the first generated value and `JOURNAL_DEVELOPMENT_WRAPPING_KEY` to the second. Keep both private. Preserve the encryption key across restarts: replacing it makes existing local encrypted journals unreadable. Do not overwrite an existing `.env` or key.

```bash
npm run infra:up
npm run prisma:validate
npm run prisma:generate
npm run prisma:deploy
npm run dev
```

Open [localhost:3000](http://localhost:3000).

| Service    | Local address           |
| ---------- | ----------------------- |
| Next.js    | `http://localhost:3000` |
| PostgreSQL | `127.0.0.1:55432`       |
| Redis      | `127.0.0.1:56379`       |

`npm run infra:down` stops the infrastructure while preserving the PostgreSQL volume. `npm run prisma:deploy` applies committed migrations; `npm run prisma:migrate` authors new ones.

Configuration is validated at startup. Next.js gives `.env.local` precedence over `.env`, while Prisma CLI reads `.env`; keep database and authentication settings consistent between them. See [local infrastructure](docs/local-infrastructure.md) and [environment configuration](docs/environment.md) for existing databases, port overrides, and deployment settings.

## Optional services and privacy boundaries

- **Redis:** unset `REDIS_URL` to run without it. PostgreSQL remains the durable rate-limit authority; analytics fall back to uncached computation.
- **AI:** leave the AI variables blank to disable the provider. To configure it, set `AI_JOURNAL_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, and `AI_JOURNAL_MODEL`. Configuration alone does not grant permission: each user must explicitly enable AI analysis. AI interpretations are labeled separately from user-entered facts.
- **Google sign-in:** configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` with the documented callback URL in [.env.example](.env.example).
- **Encryption:** sensitive server-stored journal content is encrypted separately from analytics-friendly structured fields. This is server-side encryption, not end-to-end encryption. Local IndexedDB drafts and queued content are not protected by the server's encryption layer.
- **Logging:** structured server logs contain bounded metadata such as route templates, status, duration, and generated request IDs. They exclude journal text, credentials, keys, and raw AI prompts. Hosting/proxy logging must be configured separately.

See [encryption design](docs/architecture/journal-encryption-design.md), [key operations](docs/architecture/journal-encryption-operations.md), and [observability](docs/observability.md).

## Development checks and tests

```bash
npm run check               # ESLint, Stylelint, and formatting
npm run prisma:validate
npm run prisma:generate
npm run typegen             # Generate Next.js types on a fresh checkout
npm run typecheck
npm test                    # Unit and React Testing Library tests
npm run build               # Production compilation
```

Database and browser tests use a separate disposable PostgreSQL instance and a dedicated application server:

```bash
npm run test:infra          # Test database on 127.0.0.1:55433
npm run test:integration    # Repository/service and API contracts
npx playwright install chromium
npm run test:e2e            # Critical browser journeys
npm run test:infra:down
```

Run integration and browser suites sequentially; both use port `3200`. To use an installed Chrome locally, run `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`. Tests cover authentication, journal CRUD, dashboard/analytics, AI-disabled privacy, unauthorized access, and email-change re-authentication.

[GitHub Actions](.github/workflows/tests.yml) runs on pull requests, pushes, and manual dispatch. It installs locked dependencies, validates Prisma, runs lint/format/type checks, unit/UI and security tests, PostgreSQL integration tests, browser journeys, and a production build. See [testing strategy](docs/testing.md) for isolation, specialized suites, and failure artifacts.

## Deployment and current limitations

Deploy as a Next.js server with PostgreSQL; static export is not supported. Build with `npm ci`, `npm run prisma:generate`, and `npm run build`; apply `npm run prisma:deploy` as a release step, then run `npm run start`.

At runtime, configure `DATABASE_URL`, `AUTH_SECRET`, the public HTTPS `AUTH_URL`, and production encryption settings. No AWS account is required:

```dotenv
JOURNAL_KEY_PROVIDER=secret-key
JOURNAL_ENCRYPTION_ENV=vibejournal-production
JOURNAL_SECRET_WRAPPING_KEY=<base64-encoded 32-byte secret>
JOURNAL_DATA_KEY_VERSION=1
```

Generate the wrapping secret once with `openssl rand -base64 32`, store it in your hosting provider's server-only secrets, and keep a separate secure backup. Preserve both the secret and environment identifier across deployments. Losing either can make existing journals unreadable. Do not commit the secret or expose it through `NEXT_PUBLIC_*`. Redis and AI can remain unset.

AWS KMS remains optional: use `JOURNAL_KEY_PROVIDER=aws-kms` with `AWS_REGION`, `JOURNAL_KMS_KEY_ID`, and an AWS identity with the documented permissions. Production still rejects the development provider. These instructions assume a fresh database: changing providers does not migrate existing encrypted data. See [key operations](docs/architecture/journal-encryption-operations.md) before any cutover or rotation. The current Compose configuration is local infrastructure, not a production deployment template.

Known follow-ups:

- Password-reset tokens and confirmation exist, but production email delivery is not implemented. Development exposes a reset token for local testing only.
- The legacy settings/profile path still loads full journal history; it should move to a server aggregate endpoint.
- Redis invalidation can be missed during an outage, allowing stale analytics after recovery until the five-minute cache TTL expires.
- Google-account email changes require a future verified linking flow and are currently rejected.
- Music candidates are enriched with free ReccoBeats audio estimates and MusicBrainz language metadata when conservatively matched. Coverage and emotional fit are not guaranteed; unknown attributes remain labeled. Spotify playlist creation is not implemented.
- Offline support is local drafts and mutation replay, not a complete offline application shell. Attachment metadata does not provide durable media uploads.

The [prioritized engineering review](docs/engineering-review.md) records fixed issues and remaining architectural/query work.

## Documentation

- [Authentication](docs/authentication.md), [database](docs/database.md), and [journal API](docs/journal-api.md)
- [Dashboard API](docs/dashboard-api.md) and [analytics](docs/analytics.md)
- [Journal AI analysis](docs/journal-analysis.md), [weekly reflections](docs/weekly-reflection.md), and [music recommendations](docs/music-recommendations.md)
- [Draft storage](docs/local-journal-drafts.md), [sync queue](docs/journal-sync.md), and [conflict handling](docs/journal-conflicts.md)
- [JSON export format](docs/data/export-format.md), [account deletion](docs/data/account-deletion.md), and [security audit events](docs/data/security-audit.md)
- [Rate limiting](docs/rate-limiting.md), [Redis](docs/redis.md), and [analytics caching](docs/analytics-cache.md)
