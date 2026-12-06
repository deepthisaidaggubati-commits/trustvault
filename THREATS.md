# THREATS.md — TrustVault Threat Model

## 1. Methodology
STRIDE analysis across all system boundaries (browser, Next.js Route Handlers / Server Components, Services layer, Postgres / `trustvault_app` role, encrypted blob storage, and append-only `audit_log`), paired with an attack tree for the primary adversary goal (*"read, download, or tamper with a document or audit entry I am not authorized to touch"*), mapped to OWASP Top 10 (A01 Broken Access Control) and OWASP ASVS controls.

## 2. Threat Matrix

| ID | Threat (STRIDE) | Attack path | Control | Code location | Tests | Status |
|---|---|---|---|---|---|---|
| TH-01 | IDOR by guessing or changing the id (I, E) | `/api/documents/<other id>/download` | `resolveAccess()` + `can()`; uniform 404; UUIDs | `src/server/authz/resolve-access.ts`, `src/server/authz/policy.ts` | T-G1-01, T-G1-03 | implemented (T-G1-01,03 green) |
| TH-02 | Direct API calls bypassing UI (E) | curl/Postman | All checks in services; UI is cosmetic | `src/server/services/documents.ts`, `src/server/services/shares.ts`, `src/app/api/documents/**` | T-G1-*, T-G3-* | implemented (G1 & G3 green) |
| TH-03 | Client-side tricks: edit hidden fields, JS, permission values (T, E) | DevTools | Server derives permission from DB only; zod enums | `src/lib/validation.ts` (`signupSchema`, `shareInputSchema`), `src/server/authz/resolve-access.ts` | T-G3-02, T-AUTH-07 | implemented (T-G3-02, T-AUTH-07 green) |
| TH-04 | Middleware bypass (CVE-2025-29927 class) (E) | `x-middleware-subrequest` header | No authz in middleware/proxy | `src/server/auth/current-user.ts`, `src/app/api/auth/*` | T-AUTH-10 | partial (auth green; doc routes in P4–P6) |
| TH-05 | Stale access through a cached response (I) | CDN/browser cache after revoke | `no-store`, dynamic routes, `Vary: Cookie` | `src/server/http/respond.ts`, `src/server/http/content-response.ts` | T-G1-09, T-G2-01 | implemented (T-G1-09, T-G2-01 green) |
| TH-06 | Bearer URL outliving revoke (E) | Presigned/share-token URL | None exist; bytes proxied through authz | `src/app/api/documents/[id]/{view,download}/route.ts` | T-G2-01, design | implemented (T-G2-01 green) |
| TH-07 | Stale permissions in the session (E) | JWT with embedded perms | Opaque session; perms read per request | `src/server/auth/session.ts` (`validateSessionToken`), `src/server/authz/resolve-access.ts` | T-G2-05, T-AUTH-01 | implemented (T-G2-05, T-AUTH-01 green) |
| TH-08 | Grantee escalation: re-share, upgrade (E) | POST share as grantee | `manage` = owner/admin | `src/server/services/shares.ts`, `src/server/authz/policy.ts` | T-G3-02, T-G3-03 | implemented (T-G3-02,03 green) |
| TH-09 | Managing another user's doc by naming its id (E) | POST/DELETE share, DELETE doc | `manage` checked against DB owner | `src/server/services/documents.ts`, `src/server/services/shares.ts` | T-G4-01..03 | implemented (T-G4-01..03 green) |
| TH-10 | Share-id IDOR on revoke (E) | DELETE `/shares/<someone's share id>` | Revoke keyed by `(doc, grantee)` after owner check | `src/server/services/shares.ts` (`revokeShare`), `src/app/api/documents/[id]/shares/[granteeId]/route.ts` | T-G4-02 | implemented (T-G4-02 green) |
| TH-11 | Session theft through XSS (S, I) | Inject script | HttpOnly cookie; React escaping; CSP; no user HTML | `src/server/auth/cookies.ts` (`sessionCookieOptions`) | T-HDR-01, T-UP-04, T-AUTH-03 | partial (HttpOnly cookie green; CSP in P8) |
| TH-12 | Stored XSS through uploaded HTML/SVG (E) | Upload + view inline | Allowlist, magic bytes, nosniff, CSP sandbox | `src/server/security/upload-validation.ts`, `src/server/http/content-response.ts` | T-UP-02, T-UP-04 | implemented (T-UP-02,04 green) |
| TH-13 | CSRF on mutations (T) | Cross-site form/fetch | SameSite=Lax + Origin/Sec-Fetch-Site check | `src/server/security/origin.ts` (`assertSameOriginForMutation`), `src/server/auth/cookies.ts` | T-AUTH-08 | implemented (T-AUTH-08 green) |
| TH-14 | Cross-site triggering of content requests (I, R) | `<img src=/download>` from another site | Fetch-Metadata isolation | `src/server/security/fetch-metadata.ts` (`assertFetchMetadataAllowed`) | T-HDR-02 | implemented (T-HDR-02 green) |
| TH-15 | Brute force / credential stuffing (S) | Password spraying | Rate limit + argon2id | `src/server/security/rate-limit.ts`, `src/server/auth/password.ts` | T-AUTH-06 | implemented (T-AUTH-06 green) |
| TH-16 | Account enumeration (I) | Login responses/timing | Generic error + dummy hash (signup 409 accepted) | `src/server/services/users.ts` (`loginUser`), `src/server/auth/password.ts` (`DUMMY_HASH`) | T-AUTH-02 | implemented (T-AUTH-02 green) |
| TH-17 | Session replay after logout / fixation (S) | Reuse an old cookie | Server-side delete; new token per login | `src/server/auth/session.ts`, `src/server/services/users.ts` (`loginUser`, `logoutUser`) | T-AUTH-04, T-AUTH-05, T-AUTH-11 | implemented (T-AUTH-04, 05, 11 green) |
| TH-18 | Mass assignment of role (E) | `role: admin` in signup | Explicit zod schema; role fixed to `user` | `src/lib/validation.ts` (`signupSchema`), `src/server/services/users.ts` (`signupUser`) | T-AUTH-07 | implemented (T-AUTH-07 green) |
| TH-19 | SQL injection (T, I) | Crafted ids/params | Parameterized Drizzle; uuid validation | `src/lib/validation.ts`, `src/server/authz/resolve-access.ts` | T-G1-03 | implemented (T-G1-03 green) |
| TH-20 | Audit edit/delete through the app (T, R) | Any API | No such code; role grants; triggers; GET-only routes | `drizzle/0001_audit_append_only.sql`, `drizzle/0002_app_role_grants.sql` | T-G5-02..05 | partial (DB green; API in P6) |
| TH-21 | Audit tampering by a DB-level actor (T, R) | Owner disables trigger + edits | Hash chain + head + verify; residual: full recompute | `drizzle/0001_audit_append_only.sql` (`audit_verify_chain`) | T-G5-06 | partial (DB green; API in P6) |
| TH-22 | Missing audit entries (R) | Action without a log | Same-tx write, fail closed; denials outside tx | `src/server/services/audit.ts` (`recordAudit`) | T-G5-01, T-G5-10 | partial (writer added; P4–P6 tests) |
| TH-23 | Audit loss through cascading deletes (R) | Delete user/doc | No FKs from audit; soft-delete docs | `src/server/db/schema.ts` (`auditLog`), `drizzle/0000_init.sql` | Schema review, T-G1-06 | partial (schema verified; P4 test) |
| TH-24 | Forged timestamps/actors (R) | Client-supplied fields | Trigger sets time; actor from session | `drizzle/0001_audit_append_only.sql` (`audit_log_before_insert`) | T-G5-09 | implemented (T-G5-09 green) |
| TH-25 | Reading others' audit logs (I) | `/api/documents/<x>/audit` | `manage` required; scoped queries | *TBD (P6)* | T-G5-08, T-G1-04 | planned |
| TH-26 | DB dump exposes files (I) | Leaked backup | AES-256-GCM, key outside DB, AAD = doc id | `src/server/security/file-crypto.ts` (`encryptFile`, `decryptFile`) | T-UP-05 | implemented (T-UP-05 green) |
| TH-27 | Secrets in the repo (I) | Public repo after deadline | `.gitignore`, env only, history scan | *TBD (P0, P8)* | P8.3 | planned |
| TH-28 | DoS through huge uploads (D) | 1 GB POST | 4 MB cap, early Content-Length check | `src/server/security/upload-validation.ts` (`assertUploadContentLength`) | T-UP-01 | implemented (T-UP-01 green) |
| TH-29 | Race: revoke during an in-flight download (E) | Timing | Transaction snapshot; bounded window; residual | `src/server/services/documents.ts`, `src/server/services/shares.ts` | Doc | documented residual risk |
| TH-30 | Admin overreach (E, R) | Admin reads content | No admin content access; admin actions audited | `src/server/authz/policy.ts` (`can`) | T-G1-07, T-G4-05 | partial (policy unit tested; API test in P6) |
| TH-31 | Method confusion (HEAD/OPTIONS) (I, R) | HEAD -> side effects | Explicit 405 | `src/app/api/documents/[id]/{view,download}/route.ts` (`HEAD`) | T-G1-10 | implemented (T-G1-10 green) |
| TH-32 | Clickjacking (T) | Framing the app | `frame-ancestors 'self'`, XFO | *TBD (P1, P8)* | T-HDR-01 | planned |
| TH-33 | Over-privileged runtime DB credential (E) | App compromise | `trustvault_app` minimal grants; owner never deployed | `drizzle/0002_app_role_grants.sql`, `src/server/db/client.ts` | T-G5-03 | implemented (T-G5-03 green) |
| TH-34 | Framework caching/prefetch leaks (I) | Static render, prefetch | `force-dynamic`, `prefetch={false}` | `src/app/api/documents/**`, `src/components/document-table.tsx` | T-G1-09 | implemented (T-G1-09 green) |

## 3. Residual Risks & Honest Limitations
*(To be completed during P4–P9)*

## 4. Manual Verification Log
*(To be completed during P8.5)*
