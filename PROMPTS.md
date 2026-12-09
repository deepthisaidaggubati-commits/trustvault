## 2026-12-06: Strangers got HTTP 200 instead of 404 on someone else's document   [authorization]
**What I asked:** "Review the existing pages and improve loading states, error messages, responsive layout, and accessibility without breaking server-side 404/revocation checks — watch out for loading.tsx affecting HTTP status codes."
**What the AI produced:** `src/app/(app)/documents/[id]/loading.tsx` to show a skeleton while loading the document detail page.
**What was wrong:** With `loading.tsx`, Next.js starts sending HTTP 200 before `DocumentDetailPage` finishes and calls `notFound()`. A stranger saw the "not found" page, but the HTTP status said 200 (breaking G1).
**What I did instead:** Deleted `src/app/(app)/documents/[id]/loading.tsx` and moved `<Suspense>` inside `src/app/(app)/documents/page.tsx`, proven by `T-G1-05` and `T-E2E-01`.
**Commit:** https://github.com/deepthisaidaggubati-commits/trustvault/commit/d49674a

## 2026-12-07: Parent loading file still streamed 200 on document detail   [authorization]
**What I asked:** "The document detail page still returns HTTP 200 to unauthorized users. Check `src/app/(app)/documents/loading.tsx`, remove the parent loading boundary if it wraps `[id]`, use Suspense only on the list page, and re-run T-G1-05 and T-E2E-01."
**What the AI produced:** Left the parent `src/app/(app)/documents/loading.tsx` in place after removing the `[id]` loading file.
**What was wrong:** Because `loading.tsx` wraps child routes, `documents/loading.tsx` still wrapped `/documents/[id]`, so strangers and revoked recipients still received HTTP 200 instead of 404 (G1/G2).
**What I did instead:** Removed `src/app/(app)/documents/loading.tsx`; both `T-G1-05` and `T-E2E-01` returned HTTP 404 again.
**Commit:** https://github.com/deepthisaidaggubati-commits/trustvault/commit/7229388

## 2026-12-09: Promoting a user to admin left no audit entry   [audit]
**What I asked:** "Review `scripts/admin/promote.ts` — it updates role to admin with no audit entry. Add `user.role_change`, a migration, transactional role update + audit insert, and `tests/db/admin-promotion.test.ts` without exposing any public API."
**What the AI produced:** `scripts/admin/promote.ts`, which ran `UPDATE users SET role='admin'` without writing to `audit_log`.
**What was wrong:** An account could be promoted to admin with no trace in the audit log, leaving a gap in G5 caught in final review.
**What I did instead:** Added `user.role_change` in `drizzle/0003_audit_role_change.sql`, ran the role update and `recordAudit` in one transaction in `scripts/admin/promote.ts`, and added `tests/db/admin-promotion.test.ts`.
**Commit:** https://github.com/deepthisaidaggubati-commits/trustvault/commit/d6645e2

## 2026-12-07: Build failed because secrets were checked at build time   [setup]
**What I asked:** "The Vercel production build fails during `Collecting page data` because `src/lib/env.ts` and `src/server/db/client.ts` check runtime secrets at build time. Defer validation until runtime while failing closed if secrets are missing."
**What the AI produced:** Eager top-level env parsing in `src/lib/env.ts` and `new Pool()` initialization in `src/server/db/client.ts`.
**What was wrong:** Next.js imports dynamic API routes during `Collecting page data` at build time when runtime secrets are absent, causing `npm run build` on Vercel to fail.
**What I did instead:** Deferred missing-env checks during `phase-production-build` in `src/lib/env.ts` and `src/server/db/client.ts` while keeping fail-closed runtime checks and `tests/unit/env.test.ts` green.
**Commit:** https://github.com/deepthisaidaggubati-commits/trustvault/commit/206d3f4

## 2026-12-09: Database SSL warnings flooded test and server logs   [security]
**What I asked:** "Repeated `pg` SSL warnings (`sslmode=require`) are flooding the logs. Add `src/server/db/connection-string.ts` to use `sslmode=verify-full` explicitly without weakening TLS checks or logging credentials, and add `tests/unit/connection-string.test.ts`."
**What the AI produced:** Connection handling in `src/server/db/client.ts` passing `sslmode=require` through to `pg`.
**What was wrong:** `pg` emitted a security deprecation warning on every connection, hiding real log messages in noise.
**What I did instead:** Added `src/server/db/connection-string.ts` to set `sslmode=verify-full` explicitly alongside unit coverage in `tests/unit/connection-string.test.ts`.
**Commit:** https://github.com/deepthisaidaggubati-commits/trustvault/commit/897033f