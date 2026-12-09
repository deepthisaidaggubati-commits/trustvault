# TrustVault — Architecture

## 1. System

```mermaid
flowchart LR
  B["Browser"] -- "HTTPS + HttpOnly session cookie" --> APP
  subgraph APP["Vercel: Next.js App Router (Node runtime, region cle1)"]
    PX["proxy.ts: CSP nonce only (no auth)"]
    PG["Pages (Server Components)"] --> SV["Services: src/server/services/*"]
    RH["Route Handlers: /api/*"] --> SV
    SV --> AZ["authz: resolveAccess() + can()"]
    SV --> AU["recordAudit() in the same transaction"]
    SV --> CR["AES-256-GCM file crypto"]
  end
  SV -- "pg as trustvault_app (SELECT/INSERT on audit_log only)" --> DB[("Neon Postgres 17, us-east-2")]
  DB --- TR["Triggers: append-only + SHA-256 hash chain"]
  CLI["scripts/* with the owner role (local only)"] --> DB
```

**The layering rule (enforced by ESLint `no-restricted-imports`):** nothing under `src/app/**` or `src/components/**` may import `@/server/db/*` or `@/server/authz/*`. Pages and route handlers reach data only through services, and every service calls `resolveAccess()` + `can()` itself. `src/proxy.ts` contains no authorization, so a middleware bypass (CVE-2025-29927 class) gains nothing.

## 2. Request lifecycle: `GET /api/documents/:id/download`

```mermaid
sequenceDiagram
  participant U as User (cookie)
  participant H as Route handler
  participant S as readDocumentContent()
  participant DB as Postgres
  U->>H: GET
  H->>H: Fetch-Metadata: cross-site → 403
  H->>DB: session = sha256(cookie), not expired → else 401
  H->>S: actor, id, 'download'
  S->>DB: BEGIN; resolveAccess (doc not deleted, owner? active share?)
  alt no relationship / bad id / deleted
    S->>DB: ROLLBACK
    S->>DB: INSERT access.denied (own statement, survives)
    H-->>U: 404 {"error":"not_found"}
  else view-only share
    S->>DB: ROLLBACK, then INSERT access.denied
    H-->>U: 403 {"error":"forbidden"}
  else owner or download share
    S->>DB: INSERT document.download (fails → whole tx fails)
    S->>DB: SELECT blob; decrypt with AAD = doc id
    S->>DB: COMMIT
    H-->>U: 200 attachment, no-store, nosniff, CSP sandbox
  end
```

Revoke is `UPDATE shares SET revoked_at = now() … WHERE document_id = $doc AND grantee_id = $grantee AND revoked_at IS NULL`, committed before the owner's request returns. The grantee's next request therefore resolves to "no relationship" → `404`. Nothing can outlive that check: there are no presigned URLs or share tokens, bytes are never cached, and sessions are opaque.

## 3. Data model

| Table              | Key points                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `users`            | `email` unique and lower-cased, `password_hash` (Argon2id), `role` `user`/`admin` (only the CLI can change it)                                                                                   |
| `sessions`         | `id` = hex SHA-256 of the token (the raw token is never stored), 12 h absolute expiry                                                                                                            |
| `documents`        | `owner_id` (RESTRICT), sanitised `filename`, detected `mime_type`, `sha256`; soft delete via `deleted_at`                                                                                        |
| `document_blobs`   | `ciphertext`, `iv` (12 B), `auth_tag` (16 B); purged on delete                                                                                                                                   |
| `shares`           | `permission` `view`/`download`, `revoked_at`/`revoked_by`; partial unique index `(document_id, grantee_id) WHERE revoked_at IS NULL`                                                             |
| `audit_log`        | `seq`, `occurred_at` (set by the trigger), actor, `action`, `document_id`, `target_user_id`, `outcome`, ip/UA, `details`, `prev_hash`, `hash`. **No foreign keys**, so nothing cascades into it. |
| `audit_chain_head` | single row `(last_seq, last_hash)`; only the SECURITY DEFINER trigger touches it                                                                                                                 |

Audit actions: `user.signup/login/login_failed/logout/role_change`, `document.upload/view/download/delete`, `share.grant/update/revoke`, `access.denied`.

## 4. Policy matrix (`src/server/authz/policy.ts`, tested cell by cell)

| Capability                                                  | Owner | Admin (not shared) | Share = download | Share = view | No relationship |
| ----------------------------------------------------------- | ----- | ------------------ | ---------------- | ------------ | --------------- |
| read_metadata                                               | ✅    | ✅                 | ✅               | ✅           | 404             |
| view                                                        | ✅    | 403                | ✅               | ✅           | 404             |
| download                                                    | ✅    | 403                | ✅               | 403          | 404             |
| manage (share, revoke, delete, list shares, document audit) | ✅    | ✅                 | 403              | 403          | 404             |

## 5. Audit integrity: three independent layers

1. **Privileges** (`drizzle/0002_app_role_grants.sql`): the runtime role `trustvault_app` has `SELECT, INSERT` on `audit_log` and nothing on `audit_chain_head`. An `UPDATE` fails with `42501`.
2. **Triggers** (`drizzle/0001_audit_append_only.sql`): `BEFORE UPDATE OR DELETE` and `BEFORE TRUNCATE` raise an exception, even for the owner.
3. **Hash chain:** `BEFORE INSERT` locks the head row (`FOR UPDATE`, so concurrent inserts serialise and the chain cannot fork), then sets `seq`, server time, `prev_hash`, and `hash = sha256(canonical row)`. `audit_verify_chain()` detects edited, deleted-middle and deleted-tail rows. `/admin` and `npm run audit:verify` show the head hash so it can be recorded outside the database.

The application writes audit rows only through `recordAudit()`, with no try/catch, so they fail closed. Success entries are written inside the action's transaction. Denials are written after the rollback, in their own statement.

## 6. Upload and content serving

`≤ 4 MB` (checked on `Content-Length` first, then on the actual bytes) → magic bytes via `file-type` (PDF/PNG/JPEG/WEBP/GIF), or strict UTF-8 `.txt/.md/.csv` stored as `text/plain`; everything else gets `415` → basename sanitised → encrypted with AES-256-GCM (random IV, AAD = document id, key only in an env var). Responses set `Content-Disposition` (RFC 6266 `filename*`), `nosniff`, `Cross-Origin-Resource-Policy: same-origin`, and a CSP `default-src 'none' … sandbox` (PDF: no sandbox so the viewer renders). There is no `Accept-Ranges` header and `HEAD` returns `405`, so one view equals one audit entry.
