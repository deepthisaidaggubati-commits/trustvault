# TrustVault

Confidential document-sharing vault with server-enforced authorization, immediate revocation, and an append-only, hash-chained PostgreSQL audit log.

- **Production URL:** https://trustvault-mcp8.vercel.app
- **Threat model:** [THREATS.md](THREATS.md)
- **Progress ledger:** [docs/PROGRESS.md](docs/PROGRESS.md)
- **AI usage log:** [PROMPTS.md](PROMPTS.md)

## Implemented So Far (Phases 0–6)

### Database & Audit Integrity (Phase 2)

- PostgreSQL via Drizzle ORM + `node-postgres` (`pg.Pool`), executing at runtime under the least-privilege `trustvault_app` role (`DATABASE_URL`).
- `audit_log` has no foreign keys (immune to cascading deletes), rejects `UPDATE`/`DELETE`/`TRUNCATE` via both database grants and triggers, overwrites `occurred_at` with `clock_timestamp()`, and maintains a serialized SHA-256 hash chain verified by `audit_verify_chain()`.

### Authentication & Sessions (Phase 3)

- **Password hashing:** `@node-rs/argon2` Argon2id (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`, `outputLen: 32`) with a module-load `DUMMY_HASH` for unknown-email timing equalization.
- **Database-backed sessions:** 256-bit CSPRNG opaque tokens (`crypto.randomBytes(32)`); only `SHA-256(token)` is persisted in `sessions`; 12-hour absolute TTL (no sliding extension); fresh token issued on every login; server-side deletion on logout.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` + `__Host-tv_session` prefix on HTTPS origins.
- **CSRF & input hardening:** Zod validation stripping unknown keys (`signupSchema`, `loginSchema`), `Origin` allowlist (`APP_ORIGINS`) and `Sec-Fetch-Site: cross-site` checks on mutations, per-email (`>= 5`) and per-IP (`>= 20`) 15-minute failed-login rate limiting backed by `audit_log`.
- **Auth routes & UI:** `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `/login`, `/signup`, and `(app)/layout.tsx` UX guard.

### Secure Document Management (Phase 4)

- **Encryption at rest:** `aes-256-gcm` with `FILE_ENCRYPTION_KEY` (32 bytes outside the DB), fresh 12-byte CSPRNG IV per file, 16-byte authentication tag, and `AAD = documentId` (`src/server/security/file-crypto.ts`).
- **Upload validation:** 4 MB limit (`413`), magic-byte inspection via `file-type` (`PDF`, `PNG`, `JPEG`, `WEBP`, `GIF`) plus strict UTF-8 `.txt`/`.md`/`.csv` stored as `text/plain` (`415` for HTML/SVG/EXE/spoofed types), and basename/character sanitization.
- **Centralized authorization:** `resolveAccess()` (single SQL query with active share join and `deleted_at IS NULL`) + pure `can()` policy matrix (`read_metadata`, `view`, `download`, `manage`). Strangers receive uniform `404`.
- **Content isolation & audit:** Proxied `/api/documents/[id]/view` (`inline`) and `/download` (`attachment`) with `Cache-Control: private, no-store, max-age=0`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: same-origin`, `Sec-Fetch-Site: cross-site` blocking (`403`), CSP `sandbox`, and `HEAD` returning `405`. Successful reads and denials are recorded in `audit_log`; `DELETE /api/documents/[id]` soft-deletes metadata while purging `document_blobs`.
- **UI:** `/documents` (owned table + drag-and-drop upload dialog) and `/documents/[id]` (preview, metadata, download, delete confirmation), with `prefetch={false}` on document links.

### Sharing & Revocation (Phase 5)

- **Owner/admin-only sharing:** `shareDocument`, `listShares`, and `revokeShare` in `src/server/services/shares.ts` enforce `can(..., 'manage')`, strip/validate payloads with Zod (`shareInputSchema`), prevent self/owner sharing (`400`), and audit `share.grant`, `share.update`, `share.revoke`, and denials.
- **Zero-delay revocation:** Revoke updates `revoked_at` scoped strictly by `(documentId, granteeId)` (never share ID); the partial unique index `WHERE revoked_at IS NULL` enforces one active share per pair while preserving revocation history.
- **Routes & UI:** `GET/POST /api/documents/[id]/shares`, `DELETE /api/documents/[id]/shares/[granteeId]`, `/shared` (`SharedTable` with `prefetch={false}`), and `SharePanel` on `/documents/[id]`.

### Audit Trail & Admin Verification (Phase 6)

- **Scoped audit reads:** `listForDocument` (requires `manage`, preserving owner audit visibility after document soft-delete), `listForActor` (owners see owned document events + their `user.*` auth events; admins see all), and `verifyChain` (`audit_verify_chain()` + head SHA-256 hash) in `src/server/services/audit.ts` with 50-row keyset pagination (`seq < cursor`).
- **Read-only audit APIs:** `GET /api/audit`, `GET /api/documents/[id]/audit`, and `GET /api/admin/audit/verify` (other methods return `405`).
- **Admin bootstrap (CLI-only):** `scripts/admin/promote.ts` (`npm run admin:promote:prod -- <email>`) elevates an account via `DATABASE_URL_OWNER`; no API or UI role-change path exists. `scripts/audit/verify.ts` (`npm run audit:verify:prod`) verifies the hash chain from CLI.
- **UI:** `/audit` (`AuditTable` with local timezone + UTC tooltips, action filter, load-more pagination, 360px stacked cards), Audit tab on `/documents/[id]`, and server-enforced `/admin` (`AdminVerifyCard`; non-admins receive 403).

### Known Limitations (Current Stage)

- UI polish/E2E browser smoke pass (Phase 7), nonce-based CSP / supply-chain & history hardening pass (Phase 8), and final documentation/demo (Phase 9) remain scheduled next.
- Admin content denial (`403` for admins on `/view`/`/download`) and audit scoping remain active; in-flight download vs. simultaneous revoke is bounded by the database transaction snapshot.
- Production account admin promotion is deferred until the project owner runs `npm run admin:promote:prod -- <email>` for their chosen account.

## Local Verification Commands

```powershell
npm run lint
npm run typecheck
npm run test:unit
npm run test:db
npm run test:api
npm run build
```

Run the Playwright API security suite against production:

```powershell
$env:BASE_URL="https://trustvault-mcp8.vercel.app"; npx playwright test --project api
```
