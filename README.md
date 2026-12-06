# TrustVault

Confidential document-sharing vault with server-enforced authorization, immediate revocation, and an append-only, hash-chained PostgreSQL audit log.

- **Production URL:** https://trustvault-mcp8.vercel.app
- **Threat model:** [THREATS.md](THREATS.md)
- **Progress ledger:** [docs/PROGRESS.md](docs/PROGRESS.md)
- **AI usage log:** [PROMPTS.md](PROMPTS.md)

## Implemented So Far (Phases 0–3)

### Database & Audit Integrity (Phase 2)
- PostgreSQL via Drizzle ORM + `node-postgres` (`pg.Pool`), executing at runtime under the least-privilege `trustvault_app` role (`DATABASE_URL`).
- `audit_log` has no foreign keys (immune to cascading deletes), rejects `UPDATE`/`DELETE`/`TRUNCATE` via both database grants and triggers, overwrites `occurred_at` with `clock_timestamp()`, and maintains a serialized SHA-256 hash chain verified by `audit_verify_chain()`.

### Authentication & Sessions (Phase 3)
- **Password hashing:** `@node-rs/argon2` Argon2id (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`, `outputLen: 32`) with a module-load `DUMMY_HASH` for unknown-email timing equalization.
- **Database-backed sessions:** 256-bit CSPRNG opaque tokens (`crypto.randomBytes(32)`); only `SHA-256(token)` is persisted in `sessions`; 12-hour absolute TTL (no sliding extension); fresh token issued on every login; server-side deletion on logout.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` + `__Host-tv_session` prefix on HTTPS origins.
- **CSRF & input hardening:** Zod validation stripping unknown keys (`signupSchema`, `loginSchema`), `Origin` allowlist (`APP_ORIGINS`) and `Sec-Fetch-Site: cross-site` checks on mutations, per-email (`>= 5`) and per-IP (`>= 20`) 15-minute failed-login rate limiting backed by `audit_log`.
- **Auth routes & UI:** `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `/login`, `/signup`, and `(app)/layout.tsx` UX guard.

### Known Limitations (Current Stage)
- Document upload, encryption at rest, viewing, downloading, sharing, revocation, and audit trail UI are scheduled for Phases 4–6 and are not yet active.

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
