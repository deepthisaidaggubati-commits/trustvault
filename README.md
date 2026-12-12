# TrustVault

A confidential document-sharing vault. The wrong person cannot reach a file, revoking access works on the very next request, and every security-relevant action lands in an append-only, hash-chained audit log.

- **Live:** https://trustvault-mcp8.vercel.app
- **Threat model:** [THREATS.md](THREATS.md) · **AI usage log:** [PROMPTS.md](PROMPTS.md)

## What it does

| Feature                                                                       | Where                                 |
| ----------------------------------------------------------------------------- | ------------------------------------- |
| Sign up / log in / log out (server-side sessions, Argon2id)                   | `/signup`, `/login`, account menu     |
| Upload a document (private to the owner by default)                           | `/documents` → **Upload**             |
| Share with a named user at **view** or **download**, change the level, revoke | `/documents/[id]` → **Sharing** panel |
| View inline / download as attachment, only at the granted level               | `/documents/[id]`                     |
| My documents and Shared with me                                               | `/documents`, `/shared`               |
| Audit trail for your documents and your sign-ins; admins see everything       | `/audit`, the document **Audit** tab  |
| Admin chain-integrity check (head hash for external recording)                | `/admin`                              |

## Security model in six lines

1. **G1:** every API route and page calls a service that runs `resolveAccess()` (one SQL query: owner? active share? deleted?) and the pure `can()` policy. Strangers get the same `404` whether or not the document exists.
2. **G2:** file bytes only leave through `/api/documents/:id/view` and `/download`, which re-check the database on every request. There are no presigned URLs, share tokens or caching (`Cache-Control: private, no-store`).
3. **G3:** separate `view` (inline) and `download` (attachment) capabilities. A viewer gets `403` on `/download`.
4. **G4:** share, revoke and delete need the `manage` capability, which only the real owner (read from the DB) or an admin has. Revoke is keyed by `(document, grantee)`, never by a client-supplied share id.
5. **G5:** `audit_log` is append-only in Postgres: the runtime role has only `SELECT, INSERT`, triggers block `UPDATE/DELETE/TRUNCATE`, and a SHA-256 hash chain is maintained by a locked trigger. Each entry is written in the same transaction as its action and fails closed.
6. **Defence in depth:** AES-256-GCM encryption at rest (AAD = document id), magic-byte upload allowlist, nonce CSP, a CSP `sandbox` on served content, Origin + Fetch-Metadata CSRF checks, and login rate limiting.

## Architecture

- **Proxy (`src/proxy.ts`):** Issues per-request CSP nonces only (no auth or authz logic, protecting against middleware-bypass classes).
- **Pages & Route Handlers (`src/app/**`):** Call `src/server/services/*` only; ESLint forbids direct imports from `src/server/db/*` or `src/server/authz/*`.
- **Service & Policy (`src/server/services/*`, `src/server/authz/*`):** Every operation runs `resolveAccess()` against Postgres and checks `can()` before reading or decrypting bytes.
- **Audit integrity (`drizzle/0001_audit_append_only.sql`, `drizzle/0002_app_role_grants.sql`):** Runtime role `trustvault_app` has `SELECT, INSERT` only on `audit_log`; triggers enforce append-only history and lock `audit_chain_head` to compute a SHA-256 chain.

## Stack

Next.js 16 (App Router, Node runtime) on Vercel · Neon Postgres 17 via Drizzle ORM + `pg` · hand-written sessions + `@node-rs/argon2` · zod · `file-type` · Tailwind v4 + shadcn/ui · Vitest + Playwright · GitHub Actions.

```
src/app/        pages + /api route handlers (no DB or authz imports — lint-enforced)
src/server/     server-only: auth/, authz/ (policy + resolver), services/, security/, http/, db/
drizzle/        SQL migrations (schema, append-only audit + hash chain, app-role grants, role-change action)
scripts/        db/set-app-role-password.ts · admin/promote.ts · audit/verify.ts
tests/          unit/ · db/ · security/ (API attack suites) · e2e/
```

## Run it locally (PowerShell)

Prerequisites: Node 22+ and a Postgres database (a Neon branch, or local Postgres 17).

```powershell
npm ci
Copy-Item .env.example .env.local   # then fill in the values (see below)
npm run db:migrate                  # schema, audit triggers, grants
npm run db:app-role                 # sets the trustvault_app role's password from APP_DB_PASSWORD
npm run dev                         # http://localhost:3000
```

| Variable              | Purpose                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`        | Runtime connection as the least-privilege `trustvault_app` role (the only DB variable on Vercel) |
| `DATABASE_URL_OWNER`  | Owner role, for migrations and CLI scripts only. **Never deployed.**                             |
| `APP_DB_PASSWORD`     | Password the setup script assigns to `trustvault_app`                                            |
| `FILE_ENCRYPTION_KEY` | base64 of 32 random bytes (AES-256-GCM)                                                          |
| `APP_ORIGINS`         | Comma-separated origins allowed for mutations (CSRF)                                             |

Make an account an admin (there is no UI or API for it; the change itself is audited as `user.role_change`):

```powershell
npm run admin:promote -- you@example.com
```

### Demo data for presentations

`npm run demo:seed` creates five fictional `@example.com` accounts (an owner in Legal, one in Finance, a board member, a revoked auditor, and an outsider) with sample PDFs, an image, Markdown and CSV files, shares, a permission upgrade, a revocation, and several denied attempts. It only calls the app's public HTTP API, so the data is encrypted and audited exactly like real use. Random passwords are written to `manuals/demo-accounts.local.md` (git-ignored). Re-running reuses existing accounts and documents.

```powershell
npm run build; npm run start:test     # in one terminal (http://localhost:3100)
npm run demo:seed                     # in another
$env:BASE_URL = "https://trustvault-mcp8.vercel.app"; npm run demo:seed   # or seed the deployed app
```

## Tests

```powershell
npm run lint; npm run typecheck
npm run test:unit        # policy matrix, crypto, upload validation, sessions (24 tests)
npm run test:db          # audit immutability, hash chain, fail-closed, promotion audit (15 tests)
npm run test:api         # Playwright API attack suites G1–G5, auth, uploads, headers (33 tests)
npm run test:e2e         # browser happy path + immediate revoke (1 test)
npm run audit:verify     # walk the whole hash chain
```

Run the attack suite against the live deployment:

```powershell
$env:BASE_URL="https://trustvault-mcp8.vercel.app"; npx playwright test --project api
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, migrations, unit, DB, build and API tests against a throwaway Postgres 17 container on every push.

## Deploy

Vercel project with region `cle1` (next to Neon `us-east-2`). Production env vars: `DATABASE_URL` (app role, pooled), `FILE_ENCRYPTION_KEY`, `APP_ORIGINS`. Run migrations from your machine with `npm run db:migrate:prod` before you deploy code that needs them.

## Known limitations (honest)

- **View-only is not DRM:** a viewer's browser receives the bytes to render them. The server guarantee is that `/download` stays refused.
- **Revoke vs an in-flight request:** a download that has already started finishes within its single transaction. Every later request is refused.
- **Login lockout:** 5 failed logins for an email lock that email out for 15 minutes, even with the right password. Anyone who knows the email can trigger this.
- **Email existence:** signup (`409`) and sharing (`404 user_not_found`) reveal whether an email is registered.
- **`/admin` for non-admins** renders an "Access denied" page with HTTP 200 and no data. The underlying API returns `403`.
- **DB-owner tampering** that recomputes the whole chain is only detectable against a head hash recorded outside the DB (shown on `/admin`).
- **Uploads** are capped at 4 MB (Vercel request body limit) and limited to PDF, PNG, JPEG, WEBP, GIF and UTF-8 `.txt`/`.md`/`.csv`.
- **Not built (out of scope):** password reset, email delivery, public links, folders, versioning, Postgres row-level security (future work).
