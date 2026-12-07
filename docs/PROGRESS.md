# TrustVault — Progress Ledger

Single source of truth for step execution status.
Plan: [docs/IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)

| Step | Title | Status | Date | Notes |
|---|---|---|---|---|
| P0.1 | Collect user inputs (repo, Neon, region, git identity, co-author) | done | 2026-12-05 | Private repo confirmed, git identity `deepthisaidaggubati`, no co-author trailer, single Neon DB (`us-east-2`), no dev branch |
| P0.2 | Verify local tooling (Node, npm, git) | done | 2026-12-05 | Node v24.12.0, npm 11.6.2, git 2.52.0 |
| P0.3 | Organize existing files into `docs/` | done | 2026-12-05 | Moved `ps.md` -> `docs/problem-statement.md`, `IMPLEMENTATION_PLAN.md` -> `docs/IMPLEMENTATION_PLAN.md` |
| P0.4 | Create ledger and rule files | done | 2026-12-05 | Created `.gitignore`, `docs/PROGRESS.md`, `AGENTS.md`, `CLAUDE.md`, `PROMPTS.md`, `THREATS.md` |
| P0.5 | First commit and push to private GitHub repo | done | 2026-12-05 | Initial commit on `main` |
| P1.1 | Scaffold Next.js (TypeScript, App Router, Tailwind) | done | 2026-12-05 | Next.js 16.5.0 + React 19.3.1 + Tailwind 4.3.3; `engines.node >=22`; dev server 200 OK |
| P1.2 | Tooling (strict TS, Prettier, ESLint import boundary) | done | 2026-12-05 | Added `noUncheckedIndexedAccess`, `noImplicitOverride`, `.prettierrc`, `no-restricted-imports` boundary, `server-only`, `zod`; `lint` & `typecheck` pass |
| P1.3 | Environment validation (`src/lib/env.ts`, `.env.example`) | done | 2026-12-05 | Added zod-validated `env.ts` and `.env.example`; `lint` & `typecheck` pass |
| P1.4 | Design system, app shell and landing page | done | 2026-12-05 | Added shadcn/ui (Radix + zinc + emerald-600/500), `SiteHeader`, `PageContainer`, `not-found.tsx`, landing page `(public)/page.tsx`; lint, typecheck & build pass |
| P1.5 | Baseline security headers, `/api/health`, Vercel region | done | 2026-12-05 | Added security headers + `poweredByHeader: false` in `next.config.ts`, `/api/health`, `vercel.json` pinned to `cle1` (`us-east-2`) |
| P1.6 | CI workflow skeleton (lint, typecheck, build) | done | 2026-12-05 | Added `.github/workflows/ci.yml` on `push`/`pull_request` (Node 24, `npm ci`, lint, typecheck, build) |
| P1.7 | First Vercel deploy (STOP: human) | done | 2026-12-05 | Live at `https://trustvault-mcp8.vercel.app`; human approved proceeding to Phase 2. |
| P2.1 | Drizzle config and Postgres client | done | 2026-12-05 | Installed `drizzle-orm`, `pg`, `drizzle-kit`, `vitest`, `dotenv-cli`, `tsx`; added `drizzle.config.ts`, `src/server/db/client.ts`, DB npm scripts; `lint` & `typecheck` pass |
| P2.2 | Database schema and initial migration | done | 2026-12-05 | Defined schema + generated `drizzle/0000_init.sql`; verified 0 FKs on `audit_log` and partial unique index `WHERE revoked_at IS NULL` |
| P2.3 | Append-only audit log + hash-chain migration | done | 2026-12-05 | Created `drizzle/0001_audit_append_only.sql` with `audit_chain_head`, SHA-256 chain triggers, mutation-blocking triggers, and `audit_verify_chain()` |
| P2.4 | Least-privilege app role and grants | done | 2026-12-05 | Added `drizzle/0002_app_role_grants.sql` and `scripts/db/set-app-role-password.ts`; migrated Neon DB; `trustvault_app` connects via pooler and fails `UPDATE audit_log` with `42501 permission denied` |
| P2.5 | Audit writer and DB immutability tests | done | 2026-12-05 | Added `src/server/services/audit.ts`, `vitest.config.mts`, `tests/stubs/server-only.ts`, `tests/db/audit-immutability.test.ts`; 6/6 DB tests (`T-G5-03,04,05,06,07,09`) passed; updated `THREATS.md` |
| P2.5-fix1 | Format codebase and tighten import-boundary lint rule | done | 2026-12-05 | Formatted 29 files with Prettier and added relative `**/server/db/*` & `**/server/authz/*` patterns to `eslint.config.mjs`; `lint`, `typecheck`, `build`, and `test:db` pass |
| P2.6 | Wire production DB health & Vercel env vars (STOP: human) | done | 2026-12-06 | Prod env vars set & redeployed on `https://trustvault-mcp8.vercel.app` (verified against `main` `2243e8c`); `GET /api/health` 200 `{"ok":true,"db":"up"}` (`cle1`, `Cache-Control: private, no-store, max-age=0`); `pg_stat_activity` showed `trustvault_app` active; 0 secrets in 8 client JS bundles; `lint`, `typecheck`, `build`, `test:db` (6/6) pass |
| P2.7 | CI Postgres service & DB tests | done | 2026-12-06 | Added `postgres:17` service, migrations, `set-app-role-password.ts`, `test:unit`, and `vitest --project db` to `.github/workflows/ci.yml`; added `tests/unit/env.test.ts` so `test:unit` runs real assertions |
| P3.1 | Argon2id password hashing | done | 2026-12-06 | Added `src/server/auth/password.ts` (Argon2id `m=19456, t=2, p=1, outputLen=32`, `DUMMY_HASH`), `serverExternalPackages` in `next.config.ts`, and `tests/unit/password.test.ts`; lint, typecheck, build & unit tests pass |
| P3.2 | Server-side sessions and cookies | done | 2026-12-06 | Added `session.ts`, `cookies.ts`, `current-user.ts`, `HttpError`, and `tests/unit/session.test.ts` (256-bit opaque tokens, SHA-256 hashed in DB, 12h absolute TTL, `__Host-` over HTTPS) |
| P3.3 | HTTP error mapping, response helpers, origin/meta guards, zod schemas | done | 2026-12-06 | Added `errors.ts`, `respond.ts`, `request-meta.ts`, `origin.ts`, `lib/validation.ts`, and `tests/unit/security-helpers.test.ts`; lint, typecheck, unit tests & build pass |
| P3.4 | Auth routes (signup, login, logout, me) + rate limit + audit | done | 2026-12-06 | Added `rate-limit.ts`, `services/users.ts`, and `/api/auth/{signup,login,logout,me}` routes with transactional audit and timing-equalized Argon2id check |
| P3.5 | Auth UI pages (`/login`, `/signup`) and `(app)` layout guard | done | 2026-12-06 | Added `AuthForm` (visibility toggle, validation, loading & error alerts), `/login`, `/signup`, `(app)/layout.tsx` guard, and authenticated `/documents` shell |
| P3.6 | Playwright API harness and T-AUTH tests | done | 2026-12-06 | Added `playwright.config.ts`, `tests/security/helpers.ts`, `tests/security/auth.spec.ts` (`T-AUTH-02..10`), `tests/db/auth-session.test.ts` (`T-AUTH-01,11`), and CI `playwright test --project api` step |
| P3.7 | Update THREATS.md for auth & live auth check | done | 2026-12-06 | Updated `THREATS.md` (`TH-03,04,07,11,13,15..18`), `README.md`, and verified live production auth & `T-AUTH` suite on `https://trustvault-mcp8.vercel.app` |
| P4.1 | File encryption at rest (AES-256-GCM with AAD = document id) | done | 2026-12-06 | Added `src/server/security/file-crypto.ts` (AES-256-GCM, random 12B IV, 16B tag, AAD=`documentId`) and `tests/unit/file-crypto.test.ts` (`T-UP-05`) |
| P4.2 | Upload validation (4 MB cap, magic bytes, UTF-8 text, filename sanitize) | done | 2026-12-06 | Added `src/server/security/upload-validation.ts` (`file-type` magic-byte allowlist, strict UTF-8 `.txt`/`.md`/`.csv`, 4 MB cap, basename sanitization) and `tests/unit/upload-validation.test.ts` |
| P4.3 | Authorization core (`can()` + `resolveAccess()`) and policy unit tests | done | 2026-12-06 | Added `src/server/authz/policy.ts`, `src/server/authz/resolve-access.ts`, and `tests/unit/policy.test.ts` (`T-UNIT-POLICY` exhaustive matrix) |
| P4.4 | Documents service with transactional audit | done | 2026-12-06 | Added `src/server/services/documents.ts` (`uploadDocument`, `listOwned`, `listSharedWithMe`, `getDocumentForActor`, `readDocumentContent`, `deleteDocument`) and `tests/db/documents.test.ts` |
| P4.5 | Document API routes (upload, list, metadata, view, download, delete) | done | 2026-12-06 | Added `fetch-metadata.ts`, `content-response.ts` (RFC 6266, `nosniff`, CSP sandbox, `no-store`), and `/api/documents` + `[id]` + `view`/`download` routes (`HEAD` -> 405) |
| P4.6 | Documents UI (`/documents`, upload dialog, `/documents/[id]`) | done | 2026-12-06 | Added `UploadDialog`, `DocumentTable` (`prefetch={false}`, responsive 360px), `DocumentPreview`, `DeleteDocumentDialog`, `/documents`, and `/documents/[id]` |
| P4.7 | Security tests for G1 and upload safety | done | 2026-12-06 | Added `tests/security/g1-no-unauthorized-access.spec.ts` (`T-AUTH-09`, `T-G1-01,02,03,05,06,09,10`, `T-G4-03`, `T-HDR-02`), `tests/security/upload-safety.spec.ts` (`T-UP-01..04`), corrupted-blob DB test, and updated `THREATS.md` + `README.md`; verified locally and on prod |
| P4.7-fix1 | Tune Playwright timeout & handle Vercel 8 KB edge URL limit | done | 2026-12-06 | Set `timeout: 60_000`, parallelized `T-G1-03` probes, added `4096`-char ID `404` check + Vercel `ROUTER_CANNOT_MATCH` check for `10 KB` path on prod; 20/20 local & prod API tests pass |
| P5.1 | Shares service (grant, change permission, revoke by `(doc, grantee)`) | done | 2026-12-06 | Added `src/server/services/shares.ts`, `shareInputSchema` in `src/lib/validation.ts`, and `tests/db/shares.test.ts` |
| P5.2 | Sharing API routes | done | 2026-12-06 | Added `GET/POST /api/documents/[id]/shares` and `DELETE /api/documents/[id]/shares/[granteeId]` (scoped by `(documentId, granteeId)`) |
| P5.3 | Shared-with-me UI (`/shared`) and Share management panel | done | 2026-12-06 | Added `SharedTable` (`prefetch={false}`, responsive), `/shared` page, `SharePanel` (grant, update permission, AlertDialog revoke + `router.refresh()`), wired into `/documents/[id]` |
| P5.4 | Security tests for G1 (rest), G2, G3, G4 | done | 2026-12-06 | Added `T-G1-04,08`, `g2-revocation.spec.ts` (`T-G2-01..06`), `g3-permission-levels.spec.ts` (`T-G3-01..05`), `g4-owner-only.spec.ts` (`T-G4-01..04,06`), updated `THREATS.md`; verified locally and on prod |
| P6.1 | Audit read service & chain verification service | done | 2026-12-06 | Added `listForDocument` (with soft-deleted owner exception), `listForActor`, `verifyChain` in `src/server/services/audit.ts`, `auditQuerySchema` in `src/lib/validation.ts`, `scripts/audit/verify.ts`, unit & DB tests |
| P6.2 | Read-only audit API endpoints | done | 2026-12-06 | Added GET-only `/api/documents/[id]/audit`, `/api/audit`, and `/api/admin/audit/verify`; `lint`, `typecheck`, `test:unit`, and `build` pass |
| P6.3 | CLI-only admin bootstrap script (STOP: human email) | done | 2026-12-06 | Added `scripts/admin/promote.ts`; actual production account promotion deferred by user for later |
| P6.4 | Audit trail UI (`/audit`, detail Audit tab, `/admin`) | done | 2026-12-06 | Added `AuditTable` (local time + UTC tooltip, filter, load more, responsive cards, `prefetch={false}`), `AdminVerifyCard`, `/audit`, `/admin` (server-enforced 403), and document Audit tab |
| P6.5 | Security & DB tests for G5 and admin actions | done | 2026-12-06 | Added `g5-audit.spec.ts` (`T-G5-01,02,08`, `T-AUTH-09`, `T-G1-04,07`, `T-G4-05`), `T-G5-10` fail-closed DB test, idle pool `ECONNRESET` fix in `client.ts`; updated `THREATS.md` & `README.md`; 21/21 unit, 13/13 DB, 31/31 local API green |
| P7.1 | UI consistency, states, accessibility and 360px responsive polish | done | 2026-12-06 | Tuned WCAG >= 4.5:1 light/dark contrast, added `(app)` error boundary and route `loading.tsx` skeletons, image loading/error states, logout toast, ARIA attributes & `prefetch={false}` on nav links; bumped unit `testTimeout: 15_000` for Windows cold imports |
| P7.1-fix1 | Keep HTTP 404 on `/documents/[id]` instead of Suspense 200 | done | 2026-12-06 | Removed `[id]/loading.tsx` and moved `/documents` skeleton into page `<Suspense>` so `notFound()` emits HTTP `404` before streaming |
| P7.1-fix2 | Remove ancestor `documents/loading.tsx` on git index | done | 2026-12-06 | Removed leftover `src/app/(app)/documents/loading.tsx` whose `<Suspense>` still wrapped `[id]`; verified `T-G1-05` & `test:e2e` return HTTP `404` |
| P7.2 | Browser E2E happy-path and revocation test | done | 2026-12-06 | Added `tests/e2e/happy-path.spec.ts` (`T-E2E-01` Chromium signup -> upload -> view-share -> Bob preview without download -> revoke -> Bob 404 reload -> Alice `/audit` -> 360px mobile overflow check); all checks green (`lint`, `typecheck`, 21/21 unit, 31/31 API, 1/1 E2E, `build`) |
| P8.1 | Nonce-based Content Security Policy | todo | | |
| P8.2 | Fetch-Metadata isolation and HTTP method hygiene tests | todo | | |
| P8.3 | Dependency audit and git history secret scan | todo | | |
| P8.4 | Attack production deployment (`BASE_URL` Playwright run + chain verify) | todo | | |
| P8.5 | Manual exploratory pass and THREATS.md verification log | todo | | |
| P8.6 | Stretch: Postgres RLS (only if >= 12h remain before deadline) | todo | | |
| P9.1 | Finalize `THREATS.md` | todo | | |
| P9.2 | Write `README.md` | todo | | |
| P9.3 | Write `docs/ARCHITECTURE.md` | todo | | |
| P9.4 | Finalize `PROMPTS.md` (STOP: human) | todo | | |
| P9.5 | Write `docs/DEMO.md` + record demo video | todo | | |
| P9.6 | Final pre-submission checks and tag `v1.0.0` | todo | | |
| P9.7 | Make GitHub repo public after 2026-12-11 09:00 (STOP: human) | todo | | |

## Deviations
- **Single Neon database (no `dev` branch):** Per user instruction in P0.1, only a single Neon Postgres database (`us-east-2`, URL ending in `ep-cold-haze-beu3h9to-pooler.c-9.us-east-2.aws.neon.tech`) is used without a separate `dev` branch. Security property impact: CI uses its own ephemeral Postgres 17 container (`P2.7`); local dev/test commands must take care not to leave broken audit chains on the shared database (e.g. `T-G5-06` tamper test runs inside a rolled-back transaction).
- **Neon region (`us-east-2`):** User's Neon instance is in `us-east-2` (AWS US East Ohio) rather than `ap-southeast-1`; `vercel.json` will pin Vercel to `cle1` (Cleveland / `us-east-2`) or `iad1` (US East) instead of `sin1`.
- **No `Co-authored-by:` trailer:** Per user instruction in P0.1, commits use only the human's git identity without an AI co-author trailer.
- **Next.js 16.5.0 `cacheComponents` disabled (`P1.4`):** `create-next-app@latest` (Next 16.5.0) added `cacheComponents: true` and `partialPrefetching: true` to `next.config.ts`. Disabled both because `cacheComponents` forbids `export const runtime = 'nodejs'` / `dynamic = 'force-dynamic'` and keeps visited routes alive via `<Activity>`, which conflicts with rule M4 (no caching/prefetching of user-specific state).
- **Node 24 Happy Eyeballs timeout & `dotenv-cli` (`P2.1`/`P2.4`):** Node 24's `autoSelectFamilyAttemptTimeout` (250 ms) timed out on cross-region Neon handshakes from India to `us-east-2`; set `setDefaultAutoSelectFamilyAttemptTimeout(5000)` in `drizzle.config.ts`, `src/server/db/client.ts`, and CLI scripts. Also invoked `dotenv-cli` explicitly in `package.json` because `dotenv` v17 provides a conflicting `dotenv` binary.
- **Vercel edge 8 KB path limit (`P4.7-fix1`):** Running `T-G1-03` against Vercel production revealed that Vercel's edge router rejects `10 KB` path segments before Next.js runs (`502` with `X-Vercel-Error: ROUTER_CANNOT_MATCH`), whereas `4 KB` paths reach Next.js and return `404`, and local/CI servers return `404` on `10 KB` paths. `T-G1-03` asserts `404` for `4 KB` on all targets, `404` for `10 KB` locally/in CI, and `404`/`414`/`502 ROUTER_CANNOT_MATCH` (never `500` or `200`) for `10 KB` against `BASE_URL`.
