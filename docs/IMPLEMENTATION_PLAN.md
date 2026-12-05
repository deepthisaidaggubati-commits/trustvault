# TrustVault — Implementation Plan (Master Spec)

> **Audience:** (1) the candidate who owns this project, and (2) any LLM coding agent (Claude Code, Cursor, Codex, Gemini CLI, Copilot, …) that will build it step by step.
> **Source of truth:** `docs/problem-statement.md` (the original `ps.md`). If this plan and the problem statement ever disagree, the problem statement wins. Stop and tell the user.
> **Deadline:** Friday **11 December 2026, 09:00** (form state at that moment is evaluated). Plan written **Saturday 5 December 2026**.
> **Plan version:** 1.0

---

## 0. How to use this document

### 0.1 For the human (candidate)
1. Read §1 (summary), §3 (decisions), and §5 (rules) once. You must be able to explain every decision; shortlisted candidates change the code live.
2. Create the accounts and resources in **§0.3** before you start the builder LLM.
3. Give the builder LLM this file and say: *"Read IMPLEMENTATION_PLAN.md and follow it exactly. Start at Phase 0."*
4. At every **🛑 STOP** marker the LLM must wait for you. Those are the points where only you can act (accounts, URLs, secrets, PROMPTS.md entries).
5. Write **PROMPTS.md entries yourself, while you work**, about things that really happened (§9). Never let an LLM invent them.
6. When everything is built, come back for the **Final Review Protocol** (§12). It produces a scored report with a "perfectness" percentage and a fix list.

### 0.2 For the builder LLM: read this first
- You are building a security-critical app. The grading is done by **attackers**, not by people looking at screenshots. Every rule in §5 is mandatory.
- Work **one step at a time** (step IDs like `P4.3`). After each step: verify → update `docs/PROGRESS.md` → commit → push. Never batch several steps into one commit.
- **Do not re-decide locked decisions** (§3, §4). If something in the plan is impossible (an API changed, a package broke), make the smallest change that keeps the security property, record it in `docs/PROGRESS.md` under "Deviations", and tell the user.
- Items tagged **[VERIFY]** depend on third-party behaviour that may have changed since this plan was written. Check the current official docs before you rely on them.
- **Your first action is Phase 0, step P0.1: ask the user for the inputs. Do not write code before that.**

### 0.3 What the human prepares before Phase 0 (the database decision is here)

**Recommended database: Neon serverless PostgreSQL (free plan).** The reasons are in §3.2. Create it like this:

1. Sign up at https://neon.com (GitHub login is fine).
2. Create a project named `trustvault`: Postgres **17** (or the newest version offered), region **AWS Asia Pacific (Singapore) `ap-southeast-1`**. If you and the evaluators are not in Asia, choose **AWS US East (N. Virginia)** and use Vercel region `iad1` instead of `sin1` everywhere below.
3. The project already has a branch called **`main`**, which is **production**. Create a second branch from it called **`dev`**, used for local development and tests. Path: *Branches → New branch*.
4. For **each** branch, copy the **direct (non-pooled) connection string for the owner role**: *Dashboard → Connect → branch = main/dev, role = `neondb_owner`, database = `neondb`, "Connection pooling" switched **off***. It looks like:
   `postgresql://neondb_owner:<password>@ep-xxxx-yyyy.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`
5. Create an **empty private GitHub repository** (no README, no .gitignore, no license), for example `trustvault`. Copy its HTTPS URL.
6. Create a **Vercel** account (https://vercel.com, "Continue with GitHub", Hobby plan, no card needed). You will import the repo in Phase 1.
7. Make sure `git config --global user.name` and `user.email` are set to **your** identity. The evaluators read the commit history.

> 🔐 **Credential hygiene:** pasting connection strings into an LLM chat sends them to that provider. That is acceptable for this project. **After the build is complete (Phase 9)**, reset the `neondb_owner` password on both branches in the Neon console, then update your local `.env` files. The app's runtime role (`trustvault_app`) has a separate password that never needs to appear in chat.

---

## 1. Executive summary

| Item | Decision |
|---|---|
| App type | Single full-stack **Next.js (App Router, TypeScript)** app, deployed on **Vercel**. |
| Database | **Neon Postgres** (`main` = prod, `dev` = dev/test), accessed through **Drizzle ORM + node-postgres**. |
| File storage | Encrypted (**AES-256-GCM**) bytes in a Postgres `document_blobs` table. Every byte goes through an authorization-checked route. **No presigned URLs, no CDN links, no share tokens.** |
| Auth | Hand-written **server-side sessions** (opaque random token, SHA-256-hashed in the DB, `HttpOnly` cookie) and **Argon2id** passwords, following the Copenhagen Book and Lucia guides. |
| Authorization | One policy module (`can()`) plus one SQL resolver (`resolveAccess()`), called by every service on every request. Nothing is enforced only in middleware, the client or the UI. |
| Audit | `audit_log` is **append-only at the database level**: (a) the app's DB role has only `SELECT, INSERT`; (b) triggers block `UPDATE/DELETE/TRUNCATE`; (c) a **SHA-256 hash chain** computed in a trigger makes any tampering detectable; (d) each audit row is written **in the same transaction** as the action it records, and the action fails if the audit write fails. |
| UI | Tailwind CSS v4 + shadcn/ui with a minimal design (Appendix C), built with the Anthropic **`frontend-design` skill**. |
| Tests | **Vitest** (unit and database-level) plus **Playwright** API "attack" suites mapped 1:1 to G1–G5. The same suite runs against the **deployed** URL. |
| CI | GitHub Actions with a Postgres 17 service container: lint, typecheck, unit, db, build, API tests. |
| Docs | `THREATS.md` (every threat → code → test ID), `PROMPTS.md` (written by the human, honest), `README.md`, `docs/PROGRESS.md` (progress ledger), `AGENTS.md` (rules for any LLM). |

**Projected score if this plan is executed faithfully:** 88–96/100, with all four hard gates passing. The main variable is how honest and specific PROMPTS.md is, and only you control that.

---

## 2. Problem analysis

The techniques used: first-principles framing, stakeholder and attacker modelling, requirement decomposition with MoSCoW, a traceability matrix, a pre-mortem, a risk register, STRIDE threat modelling (§8), and weighted decision matrices (§3).

### 2.1 First-principles framing: what is really being tested?
The problem statement says it directly: *"the part that is easy to get wrong and hard to fake."* Strip away the features and four invariants remain:

1. **Authority lives only on the server and is re-derived from the database on every request.** Nothing the client holds (an id, a URL, a token, a hidden field, a cached page) grants anything by itself.
2. **Revocation is a database write, and every access path reads that state live.** So nothing that outlives a DB check may exist: no presigned URLs, no CDN-cached responses, no JWTs with embedded permissions, no share tokens.
3. **Only the owner (or an admin) can change the access state.** The check is on the document's real owner, not on the id the caller sent.
4. **History cannot be rewritten through the app, and tampering is detectable.** Immutability is enforced below the application, in database privileges and triggers, and verified with a hash chain.

Everything else (pages, upload, lists) exists to exercise those invariants.

### 2.2 Stakeholders and attacker model
| Actor | Goal | What they will actually do |
|---|---|---|
| **Evaluator / tester** (the primary "user") | Break G1–G4, find audit gaps for G5 | Sign up as an ordinary user and try other people's document ids; replay URLs after a revoke; call the API with curl/Postman; edit requests in DevTools; try view→download; try to share or revoke someone else's document; look for audit edit/delete paths. |
| Ordinary owner | Share confidential files safely | Upload, share view/download, revoke, read the audit log. |
| Grantee | Use what was shared | View or download within the granted level. |
| Admin | Oversee | Read all audit entries, revoke or delete when needed, verify chain integrity. |
| Code reviewer (shortlist) | Make sure you understand your own code | Asks "why" questions and asks for live changes. |
| **Implicit attacker classes** | — | IDOR, privilege escalation, CSRF, XSS through uploads, session replay, brute force, cache leakage, middleware bypass, DB-credential overreach, audit tampering. |

### 2.3 Requirements decomposition (MoSCoW)

**Functional requirements**
| ID | Requirement | MoSCoW | Phase |
|---|---|---|---|
| FR-1 | Sign up / log in / log out; sessions and passwords handled server-side | Must | P3 |
| FR-2 | Upload a document; private to the owner by default | Must | P4 |
| FR-3 | Share with a specific user at `view` or `download` | Must | P5 |
| FR-4 | Access only at the shared level and only while shared | Must | P4–P5 |
| FR-5 | Revoke, effective immediately on every path | Must | P5 |
| FR-6 | Audit every security action: upload, share, revoke, view, download, login (+ signup, logout, delete, failed login, denied access) | Must | P2–P6 |
| FR-7 | Owner/admin can read the audit log for their documents; append-only | Must | P6 |
| FR-8 | "My documents" and "Shared with me" pages | Must | P4–P5 |
| FR-9 | Owner/admin can delete a document | Must (implied by G4) | P4 |
| FR-10 | Change the permission level on an existing share | Should | P5 |
| FR-11 | Admin chain-verification page | Should | P6 |
| FR-12 | Log denied access attempts (who tried, which doc) | Should | P4 |
| FR-13 | Password reset, email, public share links, folders, versioning | **Won't** (scope control; public links would weaken G2) | — |

**Non-functional requirements**
| ID | Requirement | Phase |
|---|---|---|
| NFR-1 | Real, persistent database; public URL that works in a private window on another device | P1–P2 |
| NFR-2 | Incremental, honest commit history (≥ 40 meaningful commits across the week) | All |
| NFR-3 | Automated tests that prove each guarantee; runnable against production | P3–P8 |
| NFR-4 | Migrations in the repo, config through validated env vars, no secrets in git | P1–P2 |
| NFR-5 | Code the candidate can explain: few abstractions, "why" comments on security lines | All |
| NFR-6 | Minimal, accessible, responsive UI (down to 360 px) | P1, P7 |
| NFR-7 | THREATS.md and PROMPTS.md maintained throughout | All |

### 2.4 Requirements Traceability Matrix (RTM)
| Guarantee | Design control (§4) | Main code location | Test IDs (§7) |
|---|---|---|---|
| **G1** No unauthorized access | `resolveAccess()` + `can()` in every service; uniform 404; no authz in middleware; `no-store` | `src/server/authz/*`, `src/server/services/*` | T-G1-01…10, T-AUTH-09/10 |
| **G2** Immediate revoke | Live DB check per request; no presigned/bearer URLs; no caching; opaque sessions | `services/shares.ts`, `services/documents.ts`, `http/content-response.ts` | T-G2-01…06 |
| **G3** Permission levels | Policy matrix; separate `/view` (inline) and `/download` (attachment) endpoints | `authz/policy.ts` | T-G3-01…05 |
| **G4** Owner-only control | `manage` capability = owner or admin, checked against the DB owner; revoke scoped by `(document_id, grantee_id)` | `services/shares.ts`, `services/documents.ts` | T-G4-01…06 |
| **G5** Tamper-evident audit | DB grants + triggers + hash chain + same-transaction writes + fail closed | `drizzle/*audit*.sql`, `services/audit.ts` | T-G5-01…10 |

### 2.5 Hidden requirements ("easy to get wrong")
1. **Presigned storage URLs break G2.** A 1-hour S3/Supabase signed URL still works after revoke. So file bytes are always proxied.
2. **CDN or browser caching breaks G2.** Every authorized response sends `Cache-Control: private, no-store`, and the routes are dynamic.
3. **Middleware-only auth breaks G1.** See CVE-2025-29927 (Next.js middleware bypass through the `x-middleware-subrequest` header). Middleware/proxy is only used for UX redirects and the CSP header.
4. **`ON DELETE CASCADE` from documents/users into `audit_log` silently deletes history.** The audit log has no cascading FKs, and documents are soft-deleted.
5. **Logging a denial inside a transaction that then rolls back loses the log entry.** Denials are written outside the rolled-back transaction.
6. **"Exactly one entry":** browser PDF range requests, `HEAD` requests and `<Link>` prefetch can create duplicate or phantom entries. So: no `Accept-Ranges`, `HEAD` returns 405, and `prefetch={false}` on document links.
7. **"View but not download":** a viewer necessarily receives bytes, so this cannot be absolute. Be honest about it: the server enforces separate endpoints and dispositions, and THREATS.md documents the residual risk.
8. **Serving user-uploaded HTML/SVG inline on the app origin is stored XSS**, which leads to session theft and then G1 failure. Use an upload allowlist, sniff magic bytes, `nosniff`, and a CSP sandbox.
9. **Vercel request body limit ≈ 4.5 MB** [VERIFY]. Uploads are capped at **4 MB**, with a clear error message.
10. **Vercel Deployment Protection**: preview URLs may require a Vercel login. Submit the **production** domain and test it in a private window on another device.
11. **Admin is not omnipotent.** Admin can manage (share/revoke/delete) and read audit, but cannot view or download content unless it is shared with them (least privilege, and every admin action is audited).

### 2.6 Pre-mortem: "It's 11 Dec and we failed. Why?"
| # | Failure story | Prevention in this plan |
|---|---|---|
| 1 | Live link didn't open for evaluators | Deploy on Day 1 (P1.7); check in a private window on a phone in P9.6; use the production domain |
| 2 | Revoked user could still download through a cached or signed URL | Hidden requirements 1–2; T-G2-01 runs against prod |
| 3 | IDOR on a route the LLM added without the authz call | ESLint import boundary; services-only data access; API attack suite covers every route |
| 4 | Audit entries missing or deletable | DB-level grants and triggers; T-G5 db tests; fail-closed writes |
| 5 | One giant commit at the end looks like copy-paste | One step = one commit, pushed immediately |
| 6 | PROMPTS.md thin or obviously fabricated | Human-written dated entries during work; AI-trap watchlist (§9.3) |
| 7 | Candidate can't explain the code on the shortlist call | "Explain-it" checklist at every phase; hand-written auth instead of a black box |
| 8 | Repo made public early, or secrets leaked | §5 git rules; history scan in P8.3; public only after the deadline |
| 9 | Ran out of time on UI polish | Design system set up in P1; final-quality UI built per feature; P7 is polish only |
| 10 | Free DB paused or expired during evaluation | Neon (no 7-day pause like Supabase free, no 30-day expiry like Render free Postgres) |

### 2.7 Risk register
| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Next.js/Neon/Vercel API changed since plan | Medium | Medium | [VERIFY] tags; deviations logged | Builder LLM |
| `@node-rs/argon2` native build issue on Vercel | Low | Medium | Add to `serverExternalPackages`; fallback: `node:crypto` scrypt (N=2^17, r=8, p=1) | Builder LLM |
| Neon pooler rejects the SQL-created app role | Low | Medium | Fall back to the direct host for `DATABASE_URL` with `max: 3` pool | Builder LLM |
| Chrome won't render PDF under `CSP: sandbox` | Medium | Low | Drop `sandbox` for `application/pdf` only (keep `default-src 'none'`); test in Chrome and Firefox | Builder LLM |
| Neon free compute exhausted by test loops | Low | High | Run the prod suite only in P8/P9; dev branch for daily work | Human |
| LLM fabricates "passing" claims | Medium | High | Every step pastes real command output in the phase report; CI is the referee | Human |

---

## 3. Decisions (weighted matrices, self-rated)

Scoring is 1–10. Weights: **Security fit 35%**, **Deploy reliability (free tier) 20%**, **Explainability/simplicity 20%**, **Speed to build with LLMs 15%**, **Ecosystem/docs 10%**.

### 3.1 Application stack
| Option | Sec | Deploy | Explain | Speed | Eco | **Weighted** |
|---|---|---|---|---|---|---|
| **A. Next.js (App Router) + Route Handlers + Drizzle + Neon + Vercel** | 9 | 9 | 8 | 9 | 10 | **8.95** ✅ |
| B. Express + React (Vite) + Prisma + Neon + Render | 9 | 6 (free tier cold starts ~50 s) | 9 | 7 | 9 | 8.15 |
| C. Django + Neon + Render | 9 | 6 | 8 | 7 | 8 | 7.80 |
| D. Next.js + Supabase Auth/Storage/RLS | 7 (signed URLs, JWT lag) | 6 (free pauses after 7 days idle) | 6 (logic hidden in platform) | 9 | 9 | 7.15 |
| E. Firebase | 6 | 8 | 6 | 8 | 8 | 6.90 |

**Chosen: A.** One repo, one deploy, same-origin cookies (simple CSRF story), no cold-start surprises for evaluators, a huge amount of LLM training data. **My confidence: 9/10.**

### 3.2 Database
| Option | Sec | Deploy | Explain | Speed | Eco | **Weighted** |
|---|---|---|---|---|---|---|
| **Neon Postgres** | 10 (roles, triggers, grants) | 9 (scale-to-zero, wakes in under a second, no project pause) | 9 | 9 | 9 | **9.4** ✅ |
| Supabase Postgres | 10 | 6 (pauses after 7 days idle on free) | 8 | 9 | 9 | 8.55 |
| Render Postgres (free) | 10 | 3 (expires after 30 days) | 9 | 8 | 8 | 7.95 |
| MongoDB Atlas | 6 | 9 | 7 | 8 | 8 | 7.2 |
| Turso / SQLite | 6 (no roles/grants) | 8 | 8 | 8 | 7 | 7.0 |

**Chosen: Neon.** Postgres gives real role privileges and triggers. That makes G5 true at the database layer, not just a promise in app code. Branching gives a free `dev` branch for tests. **Confidence: 9.5/10.**

### 3.3 File storage
| Option | G2-safe? | Notes | Score |
|---|---|---|---|
| **Postgres `bytea`, AES-256-GCM encrypted, ≤ 4 MB** | ✅ bytes only leave via authorized route | One system, transactional with audit, simple to explain | **9** ✅ |
| Supabase Storage private bucket via service key, proxied | ✅ if never signed | Second system; free-tier pause | 7 |
| Vercel Blob | ⚠️ URL-based access model | Easy to leak a direct URL | 5 |
| S3/R2 presigned URLs | ❌ URL outlives revoke | Violates G2 unless TTL is ~0 | 3 |
| Local disk (Render) | ❌ ephemeral | Files vanish on redeploy | 1 |

**Confidence: 9/10.** Trade-off: the size cap. Accepted and documented.

### 3.4 Authentication
| Option | Score | Why |
|---|---|---|
| **Hand-written DB sessions + Argon2id (Copenhagen Book / Lucia guide)** | **9** ✅ | ~150 lines you can explain line by line; matches "sessions handled server-side"; immediate logout |
| Better Auth (email+password, DB sessions) | 8 | Solid, but more magic to explain under live questioning |
| Auth.js (NextAuth) Credentials | 5 | JWT by default; credentials flow discouraged by maintainers |
| Clerk / Supabase Auth | 6 | External identity; JWT-based; less "server-side ownership" |

**Confidence: 8.5/10.**

### 3.5 Other locked choices
| Area | Choice | Alternatives rejected | Confidence |
|---|---|---|---|
| ORM | **Drizzle ORM + drizzle-kit** (SQL-first, custom SQL migrations for triggers/grants) | Prisma (heavier, raw-SQL migrations less natural) | 9 |
| Driver | **`pg` (node-postgres)** with a pooled Neon URL; works the same with local/CI Postgres | Neon HTTP driver (no interactive transactions) | 8.5 |
| Password hash | **`@node-rs/argon2`** argon2id (m=19456 KiB, t=2, p=1, OWASP minimum) | bcrypt (72-byte limit), plain SHA (insecure) | 9 |
| Validation | **zod** schemas at every boundary | Manual checks | 9.5 |
| File-type detection | **`file-type`** (magic bytes) and never `file.type` from the client | Trusting the browser MIME | 9 |
| Share links | **None. Sharing is to named users only**, removing the bearer-token attack class | Tokenized links (would need their own revocation store) | 9.5 |
| Error semantics | **401** unauthenticated · **404** no relationship or nonexistent (identical body) · **403** related but insufficient (e.g. viewer → download) | Always 403 (leaks existence) | 9 |
| IDs | UUID v4 (`gen_random_uuid()`), validated with zod before any query | Serial ints (guessable, though authz must not depend on this) | 9 |
| Hosting | **Vercel Hobby**, production domain, region `sin1` (match Neon) | Render (cold starts), Netlify | 9 |
| Tests | **Vitest + Playwright (API request context)** | Jest, Cypress | 9 |
| UI | **Tailwind v4 + shadcn/ui + lucide-react + sonner**, built with the **frontend-design** skill | MUI/Chakra (heavier, not minimal) | 9 |
| Package manager | **npm** (fewest surprises on Windows and with different LLMs) | pnpm/yarn | 8 |
| Node | **Node 24 LTS** on Vercel; local Node ≥ 22 works (your machine has Node 26) | — | 8.5 |
| Commits | **Conventional Commits**, one step = one commit, push after green | Squash at the end (looks fake) | 10 |

---

## 4. Locked architecture

### 4.1 System diagram
```mermaid
flowchart LR
  B["Browser"] -- "HTTPS + HttpOnly session cookie" --> APP
  subgraph APP["Vercel: Next.js App Router (Node runtime)"]
    PG["Pages (Server Components)"] --> SV["Services layer (src/server/services)"]
    RH["Route Handlers /api/*"] --> SV
    SV --> AZ["authz: resolveAccess() + can()"]
    SV --> AU["audit: recordAudit() (same transaction)"]
    SV --> CR["file-crypto: AES-256-GCM"]
  end
  SV -- "pg, role trustvault_app (least privilege)" --> DB[("Neon Postgres")]
  DB --- TR["Triggers: append-only + SHA-256 hash chain"]
```

### 4.2 Content access lifecycle (download)
```mermaid
sequenceDiagram
  participant U as User (cookie)
  participant H as GET /api/documents/:id/download
  participant DB as Postgres
  U->>H: request
  H->>DB: session lookup by sha256(token) (expiry checked)
  alt no or invalid session
    H-->>U: 401
  end
  H->>DB: BEGIN; resolveAccess(docId, user) (owner? active share? deleted?)
  alt no relationship / deleted / bad id
    H->>DB: ROLLBACK
    H->>DB: INSERT audit access.denied (own autocommit statement)
    H-->>U: 404 {"error":"not_found"}
  else share = view only
    H->>DB: ROLLBACK
    H->>DB: INSERT audit access.denied
    H-->>U: 403 {"error":"forbidden"}
  else owner or share = download
    H->>DB: INSERT audit document.download
    H->>DB: SELECT blob; decrypt
    H->>DB: COMMIT
    H-->>U: 200, attachment, Cache-Control no-store
  end
```
Revoke is `UPDATE shares SET revoked_at = now()` committed **before** the owner's request returns, so the very next request from the grantee resolves to "no relationship".

### 4.3 Data model
All timestamps are `timestamptz`. All ids are `uuid DEFAULT gen_random_uuid()` unless noted.

**`users`**: `id`, `email` (text, stored lower-cased, unique index on `email`), `password_hash` (text), `role` (enum `user_role`: `user` | `admin`, default `user`), `created_at`.

**`sessions`**: `id` (text PK = hex SHA-256 of the token; the raw token is never stored), `user_id` → users (ON DELETE CASCADE), `expires_at`, `created_at`, `ip`, `user_agent`. Absolute lifetime **12 hours**, no sliding.

**`documents`**: `id`, `owner_id` → users (ON DELETE RESTRICT), `filename` (sanitized, ≤ 255), `mime_type` (detected, allowlisted), `size_bytes` (int), `sha256` (hex of plaintext), `created_at`, `deleted_at` (nullable), `deleted_by` (nullable uuid). Index on `(owner_id) WHERE deleted_at IS NULL`.

**`document_blobs`**: `document_id` (PK, FK → documents ON DELETE CASCADE), `ciphertext` (bytea), `iv` (bytea, 12 bytes), `auth_tag` (bytea, 16 bytes). The blob row is deleted when a document is deleted (content purge). The `documents` row stays (soft delete) so audit references remain meaningful.

**`shares`**: `id`, `document_id` → documents, `grantee_id` → users, `permission` (enum `share_permission`: `view` | `download`), `granted_by` → users, `granted_at`, `revoked_at` (nullable), `revoked_by` (nullable). **Partial unique index** on `(document_id, grantee_id) WHERE revoked_at IS NULL`. Index on `(grantee_id) WHERE revoked_at IS NULL`.

**`audit_log`** (append-only):
| Column | Type | Notes |
|---|---|---|
| `id` | bigint identity (GENERATED ALWAYS) | |
| `seq` | bigint UNIQUE NOT NULL DEFAULT 0 | overwritten by the trigger: chain position |
| `occurred_at` | timestamptz NOT NULL DEFAULT now() | overwritten by the trigger with `clock_timestamp()`; clients cannot backdate |
| `actor_id` | uuid NULL | **no FK** (never cascades); null for an unknown-email failed login |
| `actor_email` | text NULL | snapshot for readability |
| `action` | enum `audit_action` | see below |
| `document_id` | uuid NULL | **no FK** |
| `target_user_id` | uuid NULL | grantee for share/revoke; **no FK** |
| `outcome` | enum `audit_outcome`: `success` / `denied` / `failure` | |
| `ip`, `user_agent` | text NULL | user agent truncated to 256 |
| `details` | jsonb NOT NULL DEFAULT '{}' | e.g. `{permission, previous_permission, attempted, reason, email, sha256}` |
| `prev_hash` | text NOT NULL DEFAULT '' | set by the trigger |
| `hash` | text NOT NULL DEFAULT '' | set by the trigger |

Indexes: `(document_id, seq DESC)`, `(actor_id, seq DESC)`, `(action, occurred_at)`, and an expression index `((details->>'email')) WHERE action = 'user.login_failed'` for rate limiting.

`audit_action` values: `user.signup`, `user.login`, `user.login_failed`, `user.logout`, `document.upload`, `document.view`, `document.download`, `document.delete`, `share.grant`, `share.update`, `share.revoke`, `access.denied`.

**`audit_chain_head`**: a single row `(id boolean PK CHECK(id), last_seq bigint, last_hash text)`. Only the SECURITY DEFINER trigger touches it, and the app role has **no** privileges on it.

### 4.4 Permission model and policy matrix
Inputs per (user, document): `isOwner`, `sharePermission` (`view` | `download` | null, active only), `isAdmin`. A deleted document means **no access for anyone** (the owner still sees its audit history).

| Capability | Owner | Admin (not owner, not shared) | Share = download | Share = view | No relationship |
|---|---|---|---|---|---|
| `read_metadata` | ✅ | ✅ | ✅ | ✅ | ❌ 404 |
| `view` (inline content) | ✅ | ❌ 403 | ✅ | ✅ | ❌ 404 |
| `download` (attachment) | ✅ | ❌ 403 | ✅ | ❌ 403 | ❌ 404 |
| `manage` (share, change, revoke, delete, list shares, document audit) | ✅ | ✅ | ❌ 403 | ❌ 403 | ❌ 404 |

`can(access, capability)` is a **pure function** with an exhaustive unit test of this table (T-UNIT-POLICY).

### 4.5 API contract
All bodies are JSON unless noted. All responses send `Cache-Control: private, no-store`. Every route is `export const dynamic = 'force-dynamic'` and `export const runtime = 'nodejs'`. Next.js 15+: route `params` is a Promise (`const { id } = await params`).

| Method & path | Auth | Capability | Success | Errors | Audit |
|---|---|---|---|---|---|
| `POST /api/auth/signup` `{email,password}` | none | — | 201 + session cookie | 400 invalid, 409 email exists, 403 bad origin | `user.signup` |
| `POST /api/auth/login` `{email,password}` | none | — | 200 + cookie | 401 generic, 429 rate-limited | `user.login` / `user.login_failed` |
| `POST /api/auth/logout` | session | — | 204, cookie cleared, session row deleted | 401 | `user.logout` |
| `GET /api/auth/me` | session | — | 200 `{id,email,role}` | 401 | — |
| `GET /api/documents?scope=owned\|shared` | session | — | 200 list | 401 | — |
| `POST /api/documents` (multipart `file`) | session | — | 201 `{id}` | 400, 413 (>4 MB), 415 (type) | `document.upload` |
| `GET /api/documents/:id` | session | read_metadata | 200 `{…, myAccess}` | 401, 404 | — (metadata only) |
| `GET /api/documents/:id/view` | session | view | 200 inline bytes | 401, 403, 404 | `document.view` / `access.denied` |
| `GET /api/documents/:id/download` | session | download | 200 attachment | 401, 403, 404 | `document.download` / `access.denied` |
| `HEAD` on the two content routes | — | — | **405** | — | — |
| `DELETE /api/documents/:id` | session | manage | 204 | 401, 403, 404 | `document.delete` |
| `GET /api/documents/:id/shares` | session | manage | 200 active shares | 401, 403, 404 | — |
| `POST /api/documents/:id/shares` `{email, permission}` | session | manage | 201 (new) / 200 (changed) | 400 self/owner/invalid, 404 user not found, 403, 404 | `share.grant` / `share.update` |
| `DELETE /api/documents/:id/shares/:granteeId` | session | manage | 204 | 401, 403, 404 (no active share) | `share.revoke` |
| `GET /api/documents/:id/audit?cursor=` | session | manage | 200 entries | 401, 403, 404 | — |
| `GET /api/audit?cursor=` | session | — | user: entries on owned docs + own auth events; admin: all | 401 | — |
| `GET /api/admin/audit/verify` | session + admin | — | 200 `{valid, checked, firstInvalidSeq, headHash}` | 401, 403 | — |
| `PUT/PATCH/DELETE` on any `/api/audit*` | — | — | **405** (no handler exported) | — | — |
| `GET /api/health` | none | — | 200 `{ok, db}` | 503 | — |

Mutation guard: if an `Origin` header is present it must be in `APP_ORIGINS`; if `Sec-Fetch-Site` is `cross-site` the request is refused. Non-browser clients (no Origin) are allowed through to normal authz, because CSRF needs a browser and browsers always send Origin on cross-site POST.

### 4.6 Pages (App Router)
| Route | Purpose | Notes |
|---|---|---|
| `/` | Minimal landing: product line + Log in / Sign up | Public |
| `/login`, `/signup` | Forms | Public; redirect to `/documents` if logged in |
| `/documents` | **My documents** (owned) + Upload button | Protected group `(app)` |
| `/shared` | **Shared with me** (with permission badge) | |
| `/documents/[id]` | Detail: metadata, preview (if view), Download (if download); owner/admin: Share panel, Delete, Audit tab | Server component calls the service and gets `notFound()` / 403 view |
| `/audit` | Audit trail for my documents (+ my auth events); admin sees all | |
| `/admin` | Admin only: chain verification, head hash, all-events link | 403 page for non-admins |
| `not-found.tsx`, `forbidden` state | Clean error pages without data | |

The UI hides controls for UX only. Every page and every API route calls services that enforce authz independently.

### 4.7 Directory layout (create exactly this)
```
trustvault/
├─ AGENTS.md                      # rules for any coding LLM (condensed §5)
├─ CLAUDE.md                      # contains "@AGENTS.md" (Claude Code import)
├─ README.md  THREATS.md  PROMPTS.md  .env.example  vercel.json
├─ docs/
│  ├─ problem-statement.md        # original ps.md
│  ├─ IMPLEMENTATION_PLAN.md      # this file
│  ├─ PROGRESS.md                 # step ledger (single source of "what's done")
│  ├─ ARCHITECTURE.md             # diagrams + data model (P9)
│  └─ DEMO.md                     # demo script (P9)
├─ drizzle/                       # generated + custom SQL migrations (committed)
├─ scripts/
│  ├─ db/set-app-role-password.ts
│  ├─ admin/promote.ts
│  └─ audit/verify.ts
├─ src/
│  ├─ app/
│  │  ├─ (public)/page.tsx  login/page.tsx  signup/page.tsx
│  │  ├─ (app)/layout.tsx  documents/page.tsx  documents/[id]/page.tsx
│  │  │        shared/page.tsx  audit/page.tsx  admin/page.tsx
│  │  ├─ api/…                    # route handlers per §4.5
│  │  ├─ layout.tsx  globals.css  not-found.tsx
│  ├─ components/ui/…             # shadcn (generated)
│  ├─ components/…                # app components (DocumentTable, ShareDialog, AuditTable…)
│  ├─ lib/env.ts  lib/validation.ts  lib/utils.ts
│  └─ server/                     # every file starts with: import 'server-only'
│     ├─ db/client.ts  db/schema.ts
│     ├─ auth/password.ts  auth/session.ts  auth/cookies.ts  auth/current-user.ts
│     ├─ authz/policy.ts  authz/resolve-access.ts
│     ├─ services/users.ts  documents.ts  shares.ts  audit.ts
│     ├─ security/origin.ts  fetch-metadata.ts  rate-limit.ts  file-crypto.ts  upload-validation.ts  request-meta.ts
│     └─ http/errors.ts  respond.ts  content-response.ts
├─ tests/
│  ├─ stubs/server-only.ts        # empty module (vitest alias)
│  ├─ unit/…  db/…                # vitest
│  ├─ api/…   security/…          # playwright request-context suites
│  └─ e2e/…                       # playwright browser smoke
├─ drizzle.config.ts  vitest.config.ts  playwright.config.ts  eslint.config.mjs  .prettierrc
└─ .github/workflows/ci.yml
```
**Architecture rule (lint-enforced):** files under `src/app/**` and `src/components/**` may **not** import `@/server/db/*` or `@/server/authz/*`. They call `@/server/services/*` only. Configure ESLint `no-restricted-imports` with overrides.

### 4.8 Environment variables
| Var | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Vercel (Production), `.env.local` (dev branch) | **App role** `trustvault_app`, pooled host (`ep-…-pooler.…`) |
| `DATABASE_URL_OWNER` | `.env.local` (dev), `.env.prod-admin.local` (main) | Owner role, **direct** host. Migrations and scripts only. **Never on Vercel.** |
| `APP_DB_PASSWORD` | the same two local files | Password set for `trustvault_app` by script |
| `FILE_ENCRYPTION_KEY` | Vercel + `.env.local` (different values) | base64 of 32 random bytes |
| `APP_ORIGINS` | Vercel + `.env.local` | Comma list, e.g. `https://trustvault-xyz.vercel.app` / `http://localhost:3000,http://localhost:3100` |
| `BASE_URL` | shell only | Target for Playwright attack suite |

Generate a key: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
`src/lib/env.ts` validates these with zod at import and throws with a clear message if a required one is missing. `DATABASE_URL_OWNER` and `APP_DB_PASSWORD` are optional in the app schema.
`.gitignore` must contain `.env*` and `!.env.example`.

### 4.9 Security controls catalogue
| Control | Implementation |
|---|---|
| Password storage | argon2id (m=19456, t=2, p=1); password 12–128 chars; dummy-hash verify on unknown email (timing) |
| Session | 32 random bytes (`crypto.randomBytes`) → base64url token in the cookie; DB stores `sha256(token)`; 12 h absolute; deleted on logout; new token on every login |
| Cookie | `__Host-tv_session` when the origin is https (else `tv_session`); `HttpOnly; Secure; SameSite=Lax; Path=/`; Max-Age 12 h |
| Brute force | ≥ 5 `user.login_failed` for the email **or** ≥ 20 for the IP in 15 min → 429 (counted from `audit_log`) |
| CSRF | SameSite=Lax + Origin allowlist + `Sec-Fetch-Site` check on all non-GET routes |
| Cross-site content pulls | Fetch-Metadata resource isolation on `/view` and `/download` |
| Authorization | `resolveAccess()` (single SQL with LEFT JOIN on the active share) + `can()` in services; uniform 404 |
| Caching | `Cache-Control: private, no-store, max-age=0`, `Vary: Cookie`, dynamic rendering, `prefetch={false}` on doc links |
| Upload | ≤ 4 MB; magic-byte allowlist: PDF, PNG, JPEG, WEBP, GIF, plus UTF-8 text (`.txt`, `.md`, `.csv`) served as `text/plain`; SVG/HTML/everything else → 415; filename sanitized |
| Content serving | `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` (PDF: see risk register), `Cross-Origin-Resource-Policy: same-origin`, RFC 6266 `Content-Disposition` with `filename*` |
| Encryption at rest | AES-256-GCM, random 12-byte IV per file, **AAD = document id** (ciphertext cannot be swapped between documents) |
| Audit integrity | Grants (no UPDATE/DELETE/TRUNCATE) + triggers + hash chain + head row + verify function; fail closed |
| DB privilege | Runtime uses `trustvault_app` only; owner credentials never deployed |
| Headers (all pages) | CSP (nonce-based, P8), `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS, `Cross-Origin-Opener-Policy: same-origin` |
| Errors | Generic JSON errors; no stack traces or SQL errors to clients; server logs exclude tokens and passwords |

---

## 5. Global rules for the builder LLM (mandatory)

These rules are also copied, condensed, into `AGENTS.md` in P0.4, so every tool loads them automatically.

### 5.1 MUST
1. **M1 — Ask first.** Before any code, collect the inputs in P0.1. Never invent URLs or credentials.
2. **M2 — Server-side authz everywhere.** Every route handler and every server page reaches data only through `src/server/services/*`. Every service function takes an `actor` and calls `resolveAccess()` + `can()` before touching a document, share, blob or document audit.
3. **M3 — Audit in the same transaction** as the action it records. If the audit insert fails, the action fails (no `try/catch` around audit writes). **Denials** are recorded in a separate statement after the transaction returns, never inside a transaction that rolls back.
4. **M4 — No caching** of anything user-specific: `dynamic = 'force-dynamic'`, `Cache-Control: private, no-store`, no `unstable_cache`/`"use cache"`/`revalidate` on authorized data.
5. **M5 — Validate all input with zod** (body, params, query). Unknown keys are stripped (default zod object behaviour); never `.passthrough()`.
6. **M6 — One step = one commit = one push**, after the step's verification passes. Conventional Commit messages (§5.4).
7. **M7 — Update `docs/PROGRESS.md`** in the same commit as each step (status, short SHA of the previous commit if useful, date, notes).
8. **M8 — Update `THREATS.md`** whenever you add or change a security control or test.
9. **M9 — Write "why" comments** on every security-relevant line, so the candidate can explain them.
10. **M10 — Show real evidence.** In each phase report, paste the actual command output (test summaries, curl results). Never claim a test passes without running it.
11. **M11 — Windows-compatible.** npm scripts must work in PowerShell: use `dotenv-cli` and `tsx`, and no bash-only syntax.

### 5.2 MUST NOT
1. **N1** — No authorization logic only in `middleware.ts` / `proxy.ts` (Next 16 renamed middleware to proxy [VERIFY]), only in the client, or only by hiding UI.
2. **N2** — No presigned URLs, public blob URLs, share tokens or "magic links".
3. **N3** — No JWT sessions and no permissions stored in cookies or tokens.
4. **N4** — No `UPDATE`/`DELETE` on `audit_log` anywhere in the code; no `ON DELETE CASCADE` into `audit_log`; no `ALTER DEFAULT PRIVILEGES` that could grant DELETE.
5. **N5** — Do not use the client-supplied `file.type` or filename as trusted values.
6. **N6** — Do not commit `.env*` (except `.env.example`), connection strings, keys or tokens. Run `git status` and read the staged file list before every commit.
7. **N7** — No `git push --force`, no history rewriting, no squashing, no amending pushed commits, no fake dates.
8. **N8** — No features outside this plan (§2.3 "Won't"), and no new dependencies beyond §6 without telling the user why.
9. **N9** — Never weaken, skip (`.skip`) or delete a failing test to make CI green. Fix the code, or stop and report.
10. **N10** — Do not copy code from external repositories. The references in §10 are for reading only (the rules forbid submitting found code).
11. **N11** — Do not write PROMPTS.md entries on the user's behalf. You may only output a **factual draft note** describing a real mistake that happened in this session, for the user to verify and rewrite.
12. **N12** — Never put `DATABASE_URL_OWNER` in Vercel.

### 5.3 Session-start protocol (every new chat/session, any LLM)
1. Read `AGENTS.md`, then `docs/PROGRESS.md`, then the section of this plan for the first step that is not done.
2. Run `git status`, `git pull`, `git log --oneline -5`.
3. Run `npm run lint; npm run typecheck; npm run test:unit` and confirm the baseline is green before changing anything. If red, fix that first, as its own commit.
4. Continue from the first unfinished step. **Never redo a step marked done.** If a done step looks wrong, open a new "fix" step (e.g. `P4.5-fix1`) in PROGRESS.md.

### 5.4 Step protocol and commit convention
For each step: **Implement → Verify (the commands listed in the step) → Update PROGRESS.md (+ THREATS.md) → `git add -A` → review the staged list → commit → `git push` → short report.**

Commit format:
```
<type>(<scope>): <imperative summary ≤ 72 chars>

<why this change, 1–3 lines>
Refs: P4.5
```
Types: `feat`, `fix`, `test`, `docs`, `chore`, `refactor`, `ci`, `security`. Scopes: `auth`, `docs`, `shares`, `audit`, `db`, `ui`, `api`, `ci`, `threats`, `prompts`.

The commit **author is the human's git identity**. An honest `Co-authored-by:` trailer for the AI tool is optional (AI use is allowed). The user decides once in P0.1.

### 5.5 Phase gate (must pass before starting the next phase)
- [ ] `npm run lint`, `npm run typecheck`, and all test suites for the phase are green locally.
- [ ] CI is green on GitHub for the last pushed commit.
- [ ] The production deploy succeeded, and the phase's feature works on the live URL (from P2 onward).
- [ ] `docs/PROGRESS.md`, `THREATS.md` (and README if relevant) are updated.
- [ ] Phase report delivered (template §5.6), including the "Explain-it" questions.
- [ ] The human has been prompted to add any real PROMPTS.md entries from this phase.

### 5.6 Phase report template (the LLM posts this to the user at the end of each phase)
```
## Phase Pn report
Steps done: Pn.1 … Pn.k (commits: <sha> <msg> …)
Evidence: <pasted test summary lines / curl outputs>
Live check: <URL + what was verified>
Deviations from plan: <none | what + why>
Things you (human) must do now: <…>
Candidate PROMPTS.md material (real events only): <e.g. "my first revoke handler took a share id without checking ownership; test T-G4-02 caught it; fixed in <sha>">
Explain-it questions you should be able to answer: <3–5 questions>
```

### 5.7 🛑 STOP points (wait for the human)
| Step | What the LLM needs from the human |
|---|---|
| P0.1 | GitHub repo URL, Neon `main` + `dev` owner URLs, co-author trailer preference |
| P1.7 | Vercel project imported; production URL |
| P2.6 | Env vars entered in Vercel; redeploy done |
| P6.3 | Email of the account to promote to admin |
| End of each phase | Human adds PROMPTS.md entries if anything real happened |
| P9.4 | Human finalizes PROMPTS.md |
| P9.7 | Human makes the repo public **only after** 11 Dec 2026 09:00 |

---

## 6. Phases

Time estimates are for an LLM-assisted workflow. **Calendar:** see §11.

### Phase 0: Kickoff and repository (≈ 30 min) · Risk: low · My confidence in these instructions: 9.5/10

**Goal:** a private GitHub repo with the plan, the ledgers and the agent rules; first push done.

**P0.1 🛑 Ask the user** (send exactly this checklist and wait):
1. Private GitHub repo HTTPS URL (empty).
2. Neon **`main`** branch owner connection string (direct, not pooled).
3. Neon **`dev`** branch owner connection string (direct, not pooled).
4. The Neon region you chose (to set the Vercel region).
5. Confirm `git config user.name` and `user.email` are yours.
6. Do you want an honest `Co-authored-by:` trailer for the AI tool on commits? (yes/no)

Store the URLs **only** in local files created in P0.4/P2.4 (`.env.local`, `.env.prod-admin.local`). Never echo them back in full; mask passwords in any output.

**P0.2 Verify tooling** (PowerShell):
```powershell
node -v; npm -v; git --version
```
Need Node ≥ 22 (machine has 26.x; fine locally; Vercel will use 24.x), npm ≥ 10. The GitHub CLI is optional (not installed; not needed).

**P0.3 Organize the existing files:**
```powershell
New-Item -ItemType Directory -Force docs | Out-Null
Move-Item ps.md docs/problem-statement.md
Move-Item IMPLEMENTATION_PLAN.md docs/IMPLEMENTATION_PLAN.md
```

**P0.4 Create the ledger and rule files:**
- `.gitignore` (temporary; merged with Next's in P1.1): `node_modules/`, `.next/`, `.env*`, `!.env.example`, `.vercel`, `coverage/`, `playwright-report/`, `test-results/`.
- `docs/PROGRESS.md`: a table with columns `Step | Title | Status (todo/doing/done) | Date | Notes`, pre-filled with every step ID from this plan as `todo`, plus a `## Deviations` section.
- `AGENTS.md`: condensed §5 (MUST/MUST NOT, session-start, step protocol, STOP points), the architecture rule (§4.7) and the pointer "Full plan: docs/IMPLEMENTATION_PLAN.md".
- `CLAUDE.md`: the single line `@AGENTS.md`.
- `PROMPTS.md`: the header + format from §9.1 and **no entries** (the human writes them; the first may be about producing this plan).
- `THREATS.md`: the skeleton from §8 (table header + the threat rows with `Status: planned`).

**P0.5 First commit and push:**
```powershell
git init -b main
git add -A
git status            # confirm: no .env files
git commit -m "chore: initialise repository with problem statement, plan and ledgers" -m "Refs: P0.4"
git remote add origin <REPO_URL>
git push -u origin main
```
If the push asks for authentication, the human completes the Git Credential Manager browser login.

**Exit criteria:** repo is private on GitHub with 1 commit; PROGRESS shows P0 done.
**Explain-it:** Why are PROGRESS.md and AGENTS.md in the repo? (Answer: continuity across different LLM sessions/tools, and no repeated work.)

---

### Phase 1: Scaffold, design system, first deploy (≈ 2–3 h) · Risk: low · Confidence 8.5/10

**Install sources:** Node packages from the npm registry (`npm i`); shadcn components via `npx shadcn@latest`. Docs: nextjs.org/docs, ui.shadcn.com/docs/installation/next, tailwindcss.com/docs.

**P1.1 Scaffold Next.js** (into a temp folder because the repo root isn't empty):
```powershell
npx create-next-app@latest web-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --skip-install
# accept defaults for any extra prompts (Turbopack yes; React Compiler no)  [VERIFY flags with --help]
Get-ChildItem -Force web-tmp | Where-Object { $_.Name -ne '.gitignore' } | Move-Item -Destination .
Get-Content web-tmp/.gitignore | Add-Content .gitignore   # then de-duplicate lines by hand
Remove-Item -Recurse -Force web-tmp
npm install
npm run dev   # open http://localhost:3000, then stop the server
```
Also add `"engines": { "node": ">=22" }` to package.json.
Commit: `chore: scaffold Next.js app with TypeScript, App Router and Tailwind`.

**P1.2 Tooling:**
- `tsconfig.json`: keep `strict: true`, add `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`.
- `npm i -D prettier prettier-plugin-tailwindcss` and add `.prettierrc` `{ "singleQuote": true, "semi": true, "plugins": ["prettier-plugin-tailwindcss"] }`.
- `eslint.config.mjs`: add the `no-restricted-imports` boundary (§4.7) for `src/app/**` and `src/components/**` → forbid patterns `@/server/db/*`, `@/server/authz/*`.
- npm scripts: `"lint": "eslint ."`, `"typecheck": "tsc --noEmit"`, `"format": "prettier --write ."`.
- `npm i server-only zod`.
- Verify: `npm run lint; npm run typecheck`.

Commit: `chore: add strict TypeScript, Prettier and import-boundary lint rule`.

**P1.3 Env validation:** create `src/lib/env.ts` (Appendix B.1) and `.env.example` listing every var from §4.8 with placeholder values. Commit: `feat(config): validate environment variables with zod`.

**P1.4 Design system and app shell (use the frontend-design skill):**
- **Claude Code:** install the Anthropic **frontend-design** skill. Either `/plugin marketplace add anthropics/claude-code` then `/plugin install frontend-design@claude-code-plugins`, or copy `skills/frontend-design/` from https://github.com/anthropics/skills into `.claude/skills/frontend-design/` [VERIFY current install path]. Invoke it with the brief in **Appendix C**.
- **Other tools (Cursor/Codex/Gemini):** open the same `SKILL.md` from the anthropics/skills repo, put its content into the tool's rules (`.cursor/rules/frontend-design.mdc` or the AGENTS.md "UI" section), and follow Appendix C.
- `npx shadcn@latest init` (style: default; base color: **zinc**; CSS variables: yes).
- `npx shadcn@latest add button input label card table tabs dialog alert-dialog dropdown-menu badge select separator skeleton sonner tooltip form`
- `npm i lucide-react` (if not already added by shadcn).
- Build: root `layout.tsx` (font, `<Toaster/>`, light/dark via `prefers-color-scheme`), `SiteHeader` (wordmark "TrustVault", nav: Documents · Shared · Audit · Admin (admin only) · user menu), `PageContainer` (max-w-5xl, px-4), minimal landing page `/`.
- Verify visually at 360 px and 1280 px.

Commit: `feat(ui): set up minimal design system, app shell and landing page`.

**P1.5 Baseline headers, health and region:**
- `next.config.ts` `headers()` for all routes: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `Cross-Origin-Opener-Policy: same-origin`. Also set `poweredByHeader: false`.
- `src/app/api/health/route.ts` → `{ ok: true }` (DB ping added in P2.6).
- `vercel.json`: `{ "regions": ["sin1"] }` (or `iad1` to match Neon) [VERIFY Hobby supports region selection].

Commit: `feat(api): add health endpoint, baseline security headers and region`.

**P1.6 CI skeleton:** `.github/workflows/ci.yml` on `push` and `pull_request`: checkout → setup-node (24, cache npm) → `npm ci` → lint → typecheck → `npm run build` (with dummy env values that satisfy env.ts). Push and confirm the Actions run is green.
Commit: `ci: add lint, typecheck and build workflow`.

**P1.7 🛑 First deploy (human):**
1. Vercel → *Add New → Project* → import the GitHub repo → Framework: Next.js → Settings → Node.js version 24.x → **Deploy**.
2. Note the production domain (e.g. `https://trustvault-<you>.vercel.app`). Optionally rename the project for a clean domain.
3. *Settings → Deployment Protection*: make sure the **production** domain is publicly reachable (Vercel Authentication may apply to previews only, which is fine) [VERIFY].
4. Open the URL in a private window **on your phone**. Give the URL to the LLM.

The LLM adds `APP_ORIGINS` for prod to `.env.example` docs and to PROGRESS notes.
**Exit criteria:** the live URL shows the landing page; CI is green.
**Explain-it:** Why deploy on day 1? Why is the region pinned next to the DB?

---

### Phase 2: Database, migrations, append-only audit (≈ 3–4 h) · Risk: medium · Confidence 8.5/10

**Install:** `npm i drizzle-orm pg` · `npm i -D drizzle-kit @types/pg tsx dotenv dotenv-cli vitest`
**Read:** orm.drizzle.team/docs/get-started/postgresql-new, orm.drizzle.team/docs/kit-custom-migrations, postgresql.org/docs/current/plpgsql-trigger.html, postgresql.org/docs/current/sql-grant.html, neon.com/docs/manage/roles, neon.com/docs/connect/connection-pooling.

**P2.1 DB client and config:**
- `drizzle.config.ts`: `schema: './src/server/db/schema.ts'`, `out: './drizzle'`, `dialect: 'postgresql'`, `dbCredentials: { url: process.env.DATABASE_URL_OWNER! }`, `strict: true`, `verbose: true`.
- `src/server/db/client.ts` (Appendix B.2): `pg.Pool` singleton (`max: 5`), `drizzle(pool, { schema })`, exported `db` and an `Executor` type usable for both `db` and a transaction `tx`. [VERIFY] On Vercel Fluid compute, consider `attachDatabasePool(pool)` from `@vercel/functions`.
- `.env.local` (dev branch): `DATABASE_URL_OWNER=<dev owner direct>`, `FILE_ENCRYPTION_KEY=<new key>`, `APP_ORIGINS=http://localhost:3000,http://localhost:3100`; `DATABASE_URL` is filled in P2.4.
- `.env.prod-admin.local` (main branch): `DATABASE_URL_OWNER=<main owner direct>`, `APP_DB_PASSWORD=<generated in P2.4>`. **Not** auto-loaded by Next (custom name, intentional).
- npm scripts:
  ```
  "db:generate": "drizzle-kit generate",
  "db:migrate": "dotenv -e .env.local -- drizzle-kit migrate",
  "db:migrate:prod": "dotenv -e .env.prod-admin.local -- drizzle-kit migrate",
  "db:app-role": "dotenv -e .env.local -- tsx scripts/db/set-app-role-password.ts",
  "db:app-role:prod": "dotenv -e .env.prod-admin.local -- tsx scripts/db/set-app-role-password.ts",
  "admin:promote": "dotenv -e .env.local -- tsx scripts/admin/promote.ts",
  "admin:promote:prod": "dotenv -e .env.prod-admin.local -- tsx scripts/admin/promote.ts",
  "audit:verify": "dotenv -e .env.local -- tsx scripts/audit/verify.ts",
  "audit:verify:prod": "dotenv -e .env.prod-admin.local -- tsx scripts/audit/verify.ts"
  ```

Commit: `chore(db): add Drizzle config and Postgres client`.

**P2.2 Schema and initial migration:** write `src/server/db/schema.ts` exactly per §4.3 (enums, tables, indexes, partial unique index, **no FK from audit_log**). Then `npm run db:generate -- --name init`. **Read the generated SQL** and confirm: no `ON DELETE CASCADE` touches `audit_log`; the partial unique index has `WHERE revoked_at IS NULL`.
Commit: `feat(db): add schema for users, sessions, documents, blobs, shares and audit log`.

**P2.3 Append-only + hash-chain migration:** `npx drizzle-kit generate --custom --name audit_append_only` and paste **Appendix A.1** into the created file. It contains the chain head, the payload/hash functions, the insert trigger, the mutation-blocking triggers and the verify function.
Commit: `feat(audit): enforce append-only audit log with triggers and SHA-256 hash chain`.

**P2.4 App role and grants:**
- `npx drizzle-kit generate --custom --name app_role_grants` and paste **Appendix A.2**.
- `scripts/db/set-app-role-password.ts`: connects with `DATABASE_URL_OWNER` (plain `pg`, **no** `server-only` imports), reads `APP_DB_PASSWORD`, runs `ALTER ROLE trustvault_app WITH LOGIN PASSWORD <escaped literal>` using `client.escapeLiteral()`, and prints only "ok".
- Generate two passwords (dev and prod): `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Put them in `APP_DB_PASSWORD` in `.env.local` and `.env.prod-admin.local`.
- Run: `npm run db:migrate; npm run db:app-role` (dev) and `npm run db:migrate:prod; npm run db:app-role:prod` (prod).
- Build the app URLs: take the owner URL, replace user/password with `trustvault_app:<password>`, and insert `-pooler` after the endpoint id in the host (`ep-abc-123` → `ep-abc-123-pooler`). Put the dev one in `.env.local` as `DATABASE_URL`. Keep the prod one for P2.6. [VERIFY] If the pooler rejects the role, use the direct host.
- Sanity check (dev): connect as the app role and run `UPDATE audit_log SET action = action;`. Expect `permission denied`.

Commit: `feat(db): add least-privilege app role with explicit grants`.

**P2.5 Audit writer and database tests:**
- `src/server/services/audit.ts` → `recordAudit(exec, entry)` (Appendix B.6). No try/catch.
- `vitest.config.ts`: two projects. **unit** (`tests/unit/**`) and **db** (`tests/db/**`, `fileParallelism: false`). `resolve.alias: { 'server-only': './tests/stubs/server-only.ts' }` (the real package throws outside React Server Components).
- npm: `"test:unit": "vitest run --project unit"`, `"test:db": "dotenv -e .env.local -- vitest run --project db"`.
- `tests/db/audit-immutability.test.ts` implements **T-G5-03, -04, -05, -06, -07, -09** (§7). Use two pg clients: app role (`DATABASE_URL`) and owner (`DATABASE_URL_OWNER`). The tamper test (T-G5-06) uses the owner to `ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_update_delete`, updates a row, re-enables the trigger, and expects `audit_verify_chain()` to return `valid=false`. **Only on the dev branch.** Afterwards the dev chain stays broken by design, so the test inserts into a dedicated test-run context and asserts the *first invalid seq equals the tampered row*. Alternative: wrap the whole tamper test in a transaction and `ROLLBACK` at the end, which is the preferred approach because it keeps the dev chain valid.
- Verify: `npm run test:db` → all green; paste the output.

Commit: `test(audit): prove audit log is append-only and tamper-evident at DB level`.

**P2.6 🛑 Wire production:**
- `/api/health` now runs `SELECT 1` through `db` and returns `{ ok: true, db: 'up' }` or 503.
- Human, in Vercel → *Settings → Environment Variables (Production)*: `DATABASE_URL` (prod **app role** pooled URL), `FILE_ENCRYPTION_KEY` (a **new** prod key), `APP_ORIGINS` (prod URL). Then redeploy.
- Verify: `curl https://<prod>/api/health` returns `{"ok":true,"db":"up"}`.

Commit: `feat(api): report database health`.

**P2.7 CI with Postgres:** add a `services: postgres: image: postgres:17` block (user/pass `postgres`, db `trustvault_test`, health check). Job env: `DATABASE_URL_OWNER=postgres://postgres:postgres@localhost:5432/trustvault_test`, `APP_DB_PASSWORD=ci_app_password_0123456789abcdef`, `DATABASE_URL=postgres://trustvault_app:ci_app_password_0123456789abcdef@localhost:5432/trustvault_test`, a CI-only `FILE_ENCRYPTION_KEY`, `APP_ORIGINS=http://localhost:3100`. Steps: `npx drizzle-kit migrate` → `npx tsx scripts/db/set-app-role-password.ts` → `npm run test:unit` → `npx vitest run --project db`.
Commit: `ci: run migrations and database tests against Postgres service`.

**Exit criteria:** both Neon branches migrated; the app role can't mutate audit (proven by test); prod health is up; CI is green.
**Explain-it:** How would someone edit an audit row through the app? (They can't: no code path, no grant, a blocking trigger.) What does the hash chain add? (Detection even for a DB owner who bypasses triggers.) Why is the chain head locked with `FOR UPDATE`? (It serializes concurrent inserts so the chain has no forks.)

---

### Phase 3: Authentication (≈ 3 h) · Risk: medium · Confidence 9/10

**Install:** `npm i @node-rs/argon2` · `npm i -D @playwright/test` then `npx playwright install chromium`
**Read:** thecopenhagenbook.com (Sessions, Password authentication, CSRF), lucia-auth.com (Sessions → basic implementation; Next.js), OWASP Session Management, Password Storage and Authentication cheat sheets.

**P3.1 Passwords:** `src/server/auth/password.ts` with `hashPassword()` / `verifyPassword()` using argon2id (memoryCost 19456, timeCost 2, parallelism 1, outputLen 32), plus `DUMMY_HASH`, computed once at module load, for unknown-email timing equalization. If Next bundling fails: add `serverExternalPackages: ['@node-rs/argon2']` to next.config [VERIFY]. Unit tests: a hash verifies, a wrong password fails, the hash starts with `$argon2id$`.
Commit: `feat(auth): add Argon2id password hashing`.

**P3.2 Sessions and cookies:** `session.ts`, `cookies.ts` and `current-user.ts` per **Appendix B.3**. `getCurrentUser()` is wrapped in React `cache()` (once per request); `requireUser()` throws `HttpError(401)`. Unit tests: token entropy and length; the DB stores the hash, not the token.
Commit: `feat(auth): add server-side sessions with hashed opaque tokens`.

**P3.3 HTTP and security helpers:** `http/errors.ts` (`HttpError`, `toResponse()` mapping to JSON `{error}` with no internals), `http/respond.ts` (`json()` that always adds `Cache-Control: private, no-store`), `security/request-meta.ts` (ip = first `x-forwarded-for` value on Vercel, UA truncated to 256), `security/origin.ts` (`assertSameOriginForMutation(req)` per §4.5), `lib/validation.ts` (zod: email lower-cased and trimmed, max 254; password 12–128; uuid; permission enum).
Commit: `feat(security): add request guards, error mapping and input schemas`.

**P3.4 Auth routes:** signup, login, logout and me per §4.5.
- Signup: zod → reject duplicates (409) → insert user (role **always** `user`) → create session → set cookie → audit `user.signup`, all in one transaction (session + audit).
- Login: rate-limit check (`security/rate-limit.ts`, counting `user.login_failed` from audit in the last 15 min by email ≥ 5 **or** by ip ≥ 20 → 429 and audit a `login_failed` with `details.reason='rate_limited'`). Look up the user; verify the password (dummy hash if not found). On failure, audit `user.login_failed` (`details.email`) and return 401 `{error:'invalid_credentials'}`. On success, create a session, set the cookie and audit `user.login` in the same transaction.
- Logout: delete the session row, clear the cookie, audit `user.logout`.

Commit: `feat(auth): add signup, login, logout and me endpoints with audit and rate limiting`.

**P3.5 Auth pages:** `/login` and `/signup` (client forms → fetch → redirect), the `(app)/layout.tsx` guard (`getCurrentUser()` → `redirect('/login')`; this is UX only), and a logout item in the user menu. Use the Appendix C styles.
Commit: `feat(ui): add login and signup pages and protected app layout`.

**P3.6 Playwright harness and auth tests:**
- `playwright.config.ts`: projects `api` (`tests/api/**`, `tests/security/**`, no browser) and `e2e` (`tests/e2e/**`, chromium). `use.baseURL = process.env.BASE_URL ?? 'http://localhost:3100'`. `webServer` only when `BASE_URL` is unset: `command: 'npm run build && npm run start:test'`, `port: 3100`, `reuseExistingServer: true`.
- npm: `"start:test": "next start -p 3100"`, `"test:api": "playwright test --project api"`, `"test:e2e": "playwright test --project e2e"`.
- `tests/security/helpers.ts`: `newUser()` creates an isolated `request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } })` per user and signs up `pw+<random>@example.test` with a random password. Plus `upload()`, `share()` and `revoke()` helpers.
- `tests/security/auth.spec.ts`: **T-AUTH-02…10**. Add the CI steps: `npm run build` → `npx playwright test --project api`.

Commit: `test(auth): add Playwright API harness and authentication attack tests`.

**P3.7 Docs:** fill in THREATS rows TH-11, 13, 15–18 with code locations and test IDs; PROGRESS. Push and check that live signup/login works on prod.
Commit: `docs(threats): document authentication threats and tests`.

**Exit criteria:** the auth flows work live; T-AUTH suite green locally and in CI.
**Explain-it:** Why hash the session token in the DB? (A DB leak doesn't yield usable sessions.) Why `SameSite=Lax` plus an Origin check? Why the same error for an unknown email and a wrong password?

---

### Phase 4: Documents — upload, list, view, download, delete (≈ 4 h) · Risk: high · Confidence 9/10

**Install:** `npm i file-type`
**Read:** OWASP File Upload, IDOR Prevention and Authorization cheat sheets; RFC 6266 (Content-Disposition); web.dev/articles/fetch-metadata; MDN `X-Content-Type-Options` and CSP `sandbox`.

**P4.1 File encryption:** `security/file-crypto.ts`: `encryptFile(plaintext, documentId)` → `{ciphertext, iv, authTag}` and `decryptFile(blob, documentId)`, both AES-256-GCM with AAD = documentId. Unit tests: a round trip works; the wrong documentId fails; a tampered byte fails (**T-UP-05**).
Commit: `feat(security): encrypt documents at rest with AES-256-GCM bound to document id`.

**P4.2 Upload validation:** `security/upload-validation.ts`:
- size: `> 4 MB` → 413 (check `Content-Length` first, then the actual bytes);
- type: `fileTypeFromBuffer()` must be in {pdf, png, jpeg, webp, gif}; **or** no magic bytes found AND the extension is `.txt`/`.md`/`.csv` AND the bytes decode as valid UTF-8 (`new TextDecoder('utf-8', { fatal: true })`) → stored as `text/plain`; anything else → 415;
- filename: take the basename only, strip control chars and `\ / : * ? " < > |`, collapse whitespace, cap at 255, fallback `document`.

Unit tests cover HTML, SVG, an EXE renamed `.pdf`, a 5 MB file, and a traversal name `../../etc/passwd`.
Commit: `feat(security): validate uploads by size, magic bytes and sanitized filename`.

**P4.3 Authorization core:** `authz/policy.ts` (pure `can()`, Appendix B.4) and `authz/resolve-access.ts` (single query, Appendix B.4). Unit test **T-UNIT-POLICY**: assert every cell of the §4.4 matrix.
Commit: `feat(authz): add central document access policy and resolver`.

**P4.4 Documents service** (`services/documents.ts`):
- `uploadDocument(actor, file, meta)`: in a transaction, insert the documents row, insert the encrypted blob, and audit `document.upload` with `details: {filename, size, sha256}`.
- `listOwned(actor)`, `listSharedWithMe(actor)` (join active shares, exclude deleted).
- `getDocumentForActor(actor, id)`: resolveAccess plus `read_metadata`, returning `{doc, myAccess}`. On deny: `access.denied` (attempted `read_metadata`) and NotFound/Forbidden.
- `readDocumentContent(actor, id, mode, meta)`: exactly **Appendix B.5** (audit + blob read in one transaction; denial recorded afterwards).
- `deleteDocument(actor, id, meta)`: `manage` required; in a transaction set `deleted_at/deleted_by`, delete the blob, revoke all active shares (`revoked_at`, `revoked_by`), and audit `document.delete` with `details.revokedShares`.

Commit: `feat(docs): add documents service with transactional audit`.

**P4.5 Routes:** per §4.5. Use `http/content-response.ts` (Appendix B.7) for `/view` (inline) and `/download` (attachment). Export `HEAD` returning 405 on both. Apply `security/fetch-metadata.ts` to both content routes. Malformed ids → 404 (never 500).
Commit: `feat(api): add document upload, list, metadata, view, download and delete routes`.

**P4.6 UI:**
- `/documents`: table (Name, Type, Size, Uploaded, Shared-with count) + Upload dialog (drag-and-drop zone, 4 MB / type hint, progress state, toast on success/error) + empty state.
- `/documents/[id]`: header (filename, badge with your access), metadata list, a **Preview** card (image → `<img>`; text → fetched and shown in `<pre>`; PDF → `<iframe src=".../view">`), a **Download** button only when allowed, and for owner/admin a **Delete** button with confirmation (AlertDialog).
- All document `<Link>`s use `prefetch={false}` (§2.5 item 6).

Commit: `feat(ui): add my documents page, upload dialog and document detail page`.

**P4.7 Tests:** `tests/security/g1-no-unauthorized-access.spec.ts` (**T-G1-01, 02, 03, 05, 06, 09, 10**), `tests/security/upload-safety.spec.ts` (**T-UP-01…04**), and the owner-only parts of `g3`/`g4` that don't need sharing (T-G4-03). Run locally and in CI, then deploy and spot-check live.
Commit: `test(security): add G1 and upload-safety attack tests`.

**Exit criteria:** owner flows work live; a stranger gets 404 everywhere; the suites are green.
**Explain-it:** Walk through what happens, line by line, when a stranger requests `/api/documents/<id>/download`. Why are 404 and 403 different? Why can't a revoked user use a cached copy?

---

### Phase 5: Sharing and revocation (≈ 3 h) · Risk: high · Confidence 9/10

**P5.1 Shares service** (`services/shares.ts`):
- `shareDocument(actor, docId, {email, permission}, meta)`: resolveAccess → `manage` or deny. Resolve the grantee by lower-cased email (404 `user_not_found`). Reject grantee = owner (400). In one transaction: if an active share exists, update its permission (audit `share.update` with `details:{from,to}`; if unchanged, return 200 with no audit and no change); else insert (audit `share.grant`, `targetUserId`, `details:{permission}`).
- `listShares(actor, docId)`: `manage` required; active shares with grantee email.
- `revokeShare(actor, docId, granteeId, meta)`: resolveAccess → `manage`. In one transaction: `UPDATE shares SET revoked_at=now(), revoked_by=actor WHERE document_id=$doc AND grantee_id=$grantee AND revoked_at IS NULL RETURNING id`. If no row → 404 (and no success audit). Else audit `share.revoke`.
- **Never accept a share id from the client.** The route is scoped by `(documentId, granteeId)` after the owner check (TH-10).

Commit: `feat(shares): add share, change-permission and revoke with owner-only enforcement`.

**P5.2 Routes:** `GET/POST /api/documents/[id]/shares`, `DELETE /api/documents/[id]/shares/[granteeId]`, and `GET /api/documents?scope=shared`.
Commit: `feat(api): add sharing routes`.

**P5.3 UI:**
- `/shared`: table (Name, Owner email, Your access badge, Shared on) + empty state.
- On the detail page (owner/admin): a **Share panel**: email input + permission select (View / Download) + Share button; a list of current grantees with a permission select (change) and a **Revoke** button (AlertDialog confirm), plus toasts.
- After revoke, `router.refresh()`.

Commit: `feat(ui): add shared-with-me page and share management panel`.

**P5.4 Tests:** `g1` remaining (**T-G1-04, 07, 08**), `g2-revocation.spec.ts` (**T-G2-01…06**: no sleeps between revoke and retry), `g3-permission-levels.spec.ts` (**T-G3-01…05**), `g4-owner-only.spec.ts` (**T-G4-01…06**; admin cases are added in P6). Run locally, in CI, and **against prod**: `$env:BASE_URL="https://<prod>"; npx playwright test tests/security/g2-revocation.spec.ts`.
Commit: `test(security): add G2 revocation, G3 permission and G4 ownership attack tests`.

**Exit criteria:** the full share → access → revoke → denied cycle works live; G1–G4 suites green against prod.
**Explain-it:** Why scope revoke by `(document, grantee)` instead of a share id? Why is the partial unique index needed? What happens to a download already in flight when a revoke commits? (It is bounded by the transaction snapshot; the next request is refused. Documented as a residual risk.)

---

### Phase 6: Audit trail views, admin and verification (≈ 2–3 h) · Risk: medium · Confidence 9/10

**P6.1 Audit read service** (`services/audit.ts` additions):
- `listForDocument(actor, docId, cursor)`: requires `manage` (owner/admin), **including soft-deleted documents for their owner** (special-case: resolve ownership without the `deleted_at` filter for this read only).
- `listForActor(actor, cursor)`: admin gets all entries; a user gets `document_id IN (SELECT id FROM documents WHERE owner_id = me)` OR (`actor_id = me` AND action LIKE `user.%`).
- Keyset pagination: `WHERE seq < $cursor ORDER BY seq DESC LIMIT 50`.
- `verifyChain(actor)`: admin only → `SELECT * FROM audit_verify_chain()`, plus the head hash.

Commit: `feat(audit): add scoped audit queries and chain verification service`.

**P6.2 Routes:** `GET /api/documents/[id]/audit`, `GET /api/audit`, `GET /api/admin/audit/verify`. **Export only `GET`** (Next returns 405 for other methods; confirm with a test).
Commit: `feat(api): add read-only audit endpoints`.

**P6.3 🛑 Admin bootstrap:** `scripts/admin/promote.ts <email>` (owner URL, plain `pg`; sets `role='admin'`; prints "promoted"). There is no UI or API path to change roles. Ask the human which email to promote on prod: `npm run admin:promote:prod -- you@example.com`.
Commit: `feat(admin): add CLI-only admin promotion script`.

**P6.4 UI:**
- `/audit`: dense, readable table (Time in local tz with a UTC tooltip, Actor, Action badge, Document (link if accessible), Target user, Outcome, IP), filter by action, "Load more".
- An Audit tab on the document detail page (owner/admin).
- `/admin`: a "Verify integrity" button → result card (✅ Valid · N entries · head hash in monospace, or ❌ first invalid seq), plus a link to all events.
- Footer note on the audit pages: "Append-only. Entries cannot be edited or deleted."

Commit: `feat(ui): add audit trail pages and admin integrity check`.

**P6.5 Tests:** `g5-audit.spec.ts`: **T-G5-01** (for each action, take the owner's or admin's audit count before and after and assert **exactly +1** with the correct `actor/action/document/target`), **T-G5-02** (PUT/PATCH/DELETE → 405), **T-G5-08** (scoping), **T-G4-05** (admin revoke/delete is audited as the admin). For tests that need an admin, the setup promotes a fresh user through the owner URL. Skip with a reason if `DATABASE_URL_OWNER` is absent, e.g. when running against prod. Add **T-G5-10** (fail-closed) as a db test: call `shareDocument` with an executor whose audit insert throws, and assert that no share row exists.
Commit: `test(audit): prove exactly-once audit entries, read-only API and scoping`.

**Exit criteria:** owner and admin audit views work live; prod chain verifies as valid.
**Explain-it:** Why does the denial entry survive when the transaction is rolled back? Why does a user not see audit entries for documents they don't own?

---

### Phase 7: Frontend polish (≈ 3 h) · Risk: low · Confidence 8.5/10

No new features, and no rebuilding of anything already final. This is a **polish pass with the frontend-design skill** over Appendix C:

**P7.1 Consistency and states:** consistent spacing scale and type ramp; empty, loading (Skeleton) and error states on every page; toasts for every mutation; 404/403 pages; keyboard focus rings; labels and `aria-*` on all controls; color contrast ≥ 4.5:1; dark mode check; 360 px mobile layout (tables collapse to stacked rows).
Commit: `feat(ui): polish states, accessibility and responsive layout`.

**P7.2 E2E smoke:** `tests/e2e/happy-path.spec.ts` (chromium): Alice signs up → uploads a PDF → shares view with Bob → Bob sees it in Shared and the preview loads, and there is no Download button → Alice revokes → Bob's page reload shows the 404 page → Alice's audit page shows upload/share/view/revoke/denied.
Commit: `test(e2e): add browser happy-path and revoke smoke test`.

**Exit criteria:** UI is consistent and minimal; e2e is green.

---

### Phase 8: Hardening and adversarial verification (≈ 3 h) · Risk: medium · Confidence 8/10

**P8.1 CSP:** follow the official Next.js Content Security Policy guide (nonce generated in `middleware.ts`/`proxy.ts`, **used only to set the header**: no auth there) [VERIFY current guide]. Policy: `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'; upgrade-insecure-requests`. If nonces prove impossible in the time, fall back to `script-src 'self' 'unsafe-inline'` and record it in THREATS as a residual risk. Test: **T-HDR-01**.
Commit: `security: add nonce-based Content Security Policy`.

**P8.2 Fetch-Metadata test and method hygiene:** **T-HDR-02** (a request with `Sec-Fetch-Site: cross-site` and `Sec-Fetch-Mode: no-cors` to `/download` returns 403); confirm OPTIONS/HEAD on content routes are not 200 with a body.
Commit: `test(security): verify fetch-metadata isolation and method handling`.

**P8.3 Supply chain and secrets:**
- `npm audit --omit=dev` → fix high/critical issues if a fix exists (document anything that is not fixable).
- Secret scan of the full history: `git log -p | Select-String -Pattern "postgres(ql)?://|FILE_ENCRYPTION_KEY=|neondb_owner:"` must return nothing except `.env.example` placeholders.
- Grep the codebase: no `console.log` of tokens/passwords; no `dangerouslySetInnerHTML`; no `UPDATE audit_log`/`DELETE FROM audit_log`; no `unstable_cache`/`revalidate`.

Commit: `chore(security): audit dependencies and scan history for secrets`.

**P8.4 Attack the production deployment** (your own system; allowed):
```powershell
$env:BASE_URL="https://<prod-domain>"; npx playwright test --project api
```
Paste the full summary. Every failure must be fixed and re-run. Run `npm run audit:verify:prod` and expect `valid`.
Commit (if fixes): `fix(<scope>): <what> found by production attack run`.

**P8.5 Manual exploratory pass:** use browser DevTools and curl, following the checklist in §7.3, and record results in THREATS.md "Manual verification" (date, result).
Commit: `docs(threats): record manual adversarial verification results`.

**P8.6 (Stretch; only if all is green and ≥ 12 h remain):** Postgres Row-Level Security on `documents`, `shares` and `document_blobs` as defense in depth, using `set_config('app.user_id', …, true)` per transaction. Otherwise list it under "Future work" in README. **Do not start this after 10 Dec 12:00.**

**Exit criteria:** the prod attack suite is fully green; no secrets in history; chain valid.

---

### Phase 9: Documentation, demo, submission (≈ 2–3 h) · Risk: low · Confidence 9/10

**P9.1 THREATS.md final:** every row has: Threat · STRIDE · Attack path · Control (file path + function) · Test ID(s) · Evidence (CI run or date) · Status. Also add **Residual risks & honest limitations** (§8.3) and **Manual verification** sections.
Commit: `docs(threats): finalise threat model with controls, tests and residual risks`.

**P9.2 README.md:** live URL at the top; what it does; a 6-line security model summary (G1–G5 → how); the architecture diagram; stack with reasons; local setup (exact commands); env vars table; migrations; running each test suite (including against prod); deploy steps; admin bootstrap; known limitations / unfinished (honest); links to THREATS.md, PROMPTS.md, ARCHITECTURE.md, DEMO.md.
Commit: `docs: write README with setup, security model and limitations`.

**P9.3 docs/ARCHITECTURE.md:** diagrams from §4.1/4.2, data model, policy matrix, audit design (grants + triggers + chain), and request lifecycle.
Commit: `docs: add architecture document`.

**P9.4 🛑 PROMPTS.md (human):** ensure ≥ 5 dated entries, ≥ 2 about authorization/access control/audit, each with a real commit link (§9). The LLM may only check the format and the links.
Commit (human): `docs(prompts): finalise AI usage log`.

**P9.5 docs/DEMO.md + video:** a 3–5 minute script: two browsers (normal + private) as Alice/Bob → upload → share view → Bob views, download refused (show the 403 in DevTools) → Alice changes to download → Bob downloads → Alice revokes → Bob retries the same URL → 404 → curl a random id → 404 → Alice's audit trail shows everything → admin verifies the chain. Record with OBS/Loom and put the link in the README.
Commit: `docs: add demo script`.

**P9.6 Final checks** (human + LLM):
- [ ] Private window on a **different device on mobile data**: landing, signup, upload, share, revoke all work.
- [ ] CI is green on the last commit; the prod attack suite is green (paste the output into PROGRESS).
- [ ] `npm run audit:verify:prod` → valid.
- [ ] Neon owner passwords rotated (both branches) and local `.env*` files updated; app still healthy.
- [ ] Repo still **private**. Tag the release: `git tag -a v1.0.0 -m "Submission"`, then `git push --tags`.
- [ ] Submission form filled in: both links, six questions, "I am done" ticked. **Target: Thursday 10 Dec 2026, evening.**

**P9.7 🛑 After 11 Dec 2026 09:00:** GitHub → Settings → Change visibility → Public. Not a minute earlier.

---

### Phase 10: Final review with me (Claude) — after you've tested
Bring back: the repo (local path or URL), the live URL, the last CI run link, and your own test notes. I will run the **Final Review Protocol** (§12) and return a scorecard, a perfectness %, and a prioritized fix list. Fixes then follow the same step protocol (`P10.x` IDs).

---

## 7. Test catalogue

### 7.1 Automated tests (IDs referenced by THREATS.md)
| ID | Suite | Assertion |
|---|---|---|
| T-UNIT-POLICY | unit | Every cell of the §4.4 matrix |
| T-AUTH-01 | db | Stored password hash starts with `$argon2id$`; raw password never stored |
| T-AUTH-02 | api | Wrong password and unknown email → identical 401 body |
| T-AUTH-03 | api | Session cookie has HttpOnly, SameSite=Lax, Path=/ (+ Secure and `__Host-` when https) |
| T-AUTH-04 | api | After logout, replaying the old cookie → 401 |
| T-AUTH-05 | api | Random or forged cookie → 401 |
| T-AUTH-06 | api | 6th failed login in 15 min → 429 even with the correct password |
| T-AUTH-07 | api | Signup body with `"role":"admin"` → account role is `user` |
| T-AUTH-08 | api | POST with `Origin: https://evil.example` → 403 |
| T-AUTH-09 | api | Every `/api/documents*` and `/api/audit*` route without a cookie → 401 |
| T-AUTH-10 | api | `x-middleware-subrequest` header (CVE-2025-29927 pattern) → still 401 |
| T-AUTH-11 | db | Expired session row → rejected and deleted |
| T-G1-01 | api | New upload is private: stranger → 404 on metadata, view and download |
| T-G1-02 | api | Stranger's owned/shared lists don't contain it |
| T-G1-03 | api | Random UUID, `../x`, `1 OR 1=1`, 10 KB id → 404 (never 500) |
| T-G1-04 | api | Stranger → 404 on `/shares` and `/audit` of the document |
| T-G1-05 | api | Stranger GET `/documents/<id>` page → 404 and the HTML doesn't contain the filename |
| T-G1-06 | api | Deleted document → 404 for its former grantee; owner gets 404 on content |
| T-G1-07 | api | Admin (not owner, not shared) → 403 on view/download |
| T-G1-08 | api | C cannot use a share made to B |
| T-G1-09 | api | Metadata and content responses carry `Cache-Control` containing `no-store` |
| T-G1-10 | api | HEAD on content routes → 405 |
| T-G2-01 | api | B downloads (200) → A revokes → **immediately** the same URL → 404 |
| T-G2-02 | api | After revoke: view and metadata 404; absent from B's shared list |
| T-G2-03 | api | Re-share as view → view 200, download 403 |
| T-G2-04 | api | Downgrade download→view → download immediately 403 |
| T-G2-05 | api | B's old session and old URL after revoke → 404 (no stale grant in the session) |
| T-G2-06 | api | Revoking twice → second is 404; exactly one `share.revoke` entry |
| T-G3-01 | api | View-only: `/view` 200 inline, `/download` 403 |
| T-G3-02 | api | View-only B tries to share the doc with themselves as download → 403 |
| T-G3-03 | api | Download-level B tries to share with C → 403; C still 404 |
| T-G3-04 | api | B tries DELETE → 403; the doc still exists |
| T-G3-05 | api | `/view` = `inline`; `/download` = `attachment` |
| T-G4-01 | api | Stranger POST share on A's doc → 404; no share created |
| T-G4-02 | api | Stranger DELETE `/shares/<B>` on A's doc → 404; B still has access |
| T-G4-03 | api | Stranger DELETE A's doc → 404; the doc still exists |
| T-G4-04 | api | Grantee revoking self or others → 403 |
| T-G4-05 | api | Admin can revoke and delete; audit actor = admin |
| T-G4-06 | api | Owner shares with self → 400; unknown email → 404 |
| T-G5-01 | api | Each action → exactly +1 entry with the correct actor/action/document/target |
| T-G5-02 | api | PUT/PATCH/DELETE on audit routes → 405 |
| T-G5-03 | db | App role UPDATE → `42501` permission denied |
| T-G5-04 | db | App role DELETE and TRUNCATE → error |
| T-G5-05 | db | Owner role UPDATE/DELETE → blocked by trigger |
| T-G5-06 | db | Tamper with triggers disabled (in a rolled-back transaction) → `audit_verify_chain()` reports the tampered seq |
| T-G5-07 | db | 50 concurrent inserts → contiguous seq, chain valid |
| T-G5-08 | api | Owner sees only their docs' entries; stranger can't read them; admin sees all |
| T-G5-09 | db | Inserting with `occurred_at='1999-01-01'` → stored time is now |
| T-G5-10 | db | Audit insert failure → share not created (fail closed) |
| T-UP-01 | api | 5 MB upload → 413 |
| T-UP-02 | api | HTML, SVG, EXE-renamed-.pdf → 415 |
| T-UP-03 | api | Malicious filename is sanitized in metadata and Content-Disposition |
| T-UP-04 | api | Text view → `text/plain`, `nosniff`, CSP contains `sandbox` |
| T-UP-05 | unit | Ciphertext ≠ plaintext; tampered byte or wrong doc id → decrypt fails |
| T-HDR-01 | api | Pages carry CSP, X-Frame-Options, nosniff, Referrer-Policy |
| T-HDR-02 | api | Cross-site `no-cors` fetch to `/download` → 403 |
| T-E2E-01 | e2e | Browser happy path + revoke (P7.2) |

### 7.2 Commands
| Purpose | Command |
|---|---|
| Unit | `npm run test:unit` |
| DB-level (dev branch) | `npm run test:db` |
| API attack suite, local | `npm run test:api` |
| API attack suite, **production** | `$env:BASE_URL="https://<prod>"; npx playwright test --project api` |
| Browser e2e | `npm run test:e2e` |
| Chain integrity | `npm run audit:verify` / `npm run audit:verify:prod` |

### 7.3 Manual adversarial checklist (P8.5)
1. As B, copy A's document URL into the address bar → 404 page.
2. In DevTools, re-send B's earlier successful download request after the revoke → 404.
3. Change the id in a request by one character → 404.
4. Edit the share form in DevTools to send `permission: "owner"` / `"admin"` → 400.
5. Send signup with `role: "admin"` → user role.
6. Upload `evil.html` renamed `evil.pdf` → 415.
7. Upload a `.txt` containing `<script>alert(1)</script>` → view shows the literal text and no alert.
8. Log out, then reuse the old cookie via curl → 401.
9. Call `DELETE /api/audit` → 405.
10. Run `npm run audit:verify:prod` → valid.
11. Open the site on a phone in private mode on mobile data → all flows work.

---

## 8. THREATS.md blueprint

### 8.1 Method
STRIDE per element (browser, API, services, DB, storage, audit), plus an attack tree for the root goal *"read or download a document I was not given"*, plus OWASP Top 10 A01 (Broken Access Control) and ASVS access-control, session and logging requirements as checklists.

### 8.2 Threat table (THREATS.md must contain all rows with code paths + tests)
| ID | Threat (STRIDE) | Attack path | Control | Tests |
|---|---|---|---|---|
| TH-01 | IDOR by guessing or changing the id (I, E) | `/api/documents/<other id>/download` | `resolveAccess()` + `can()`; uniform 404; UUIDs | T-G1-01,03 |
| TH-02 | Direct API calls bypassing UI (E) | curl/Postman | All checks in services; UI is cosmetic | T-G1-*, T-G3-* |
| TH-03 | Client-side tricks: edit hidden fields, JS, permission values (T, E) | DevTools | Server derives permission from the DB only; zod enums | T-G3-02, T-AUTH-07 |
| TH-04 | Middleware bypass (CVE-2025-29927 class) (E) | `x-middleware-subrequest` header | No authz in middleware/proxy | T-AUTH-10 |
| TH-05 | Stale access through a cached response (I) | CDN/browser cache after revoke | `no-store`, dynamic routes, `Vary: Cookie` | T-G1-09, T-G2-01 |
| TH-06 | Bearer URL outliving revoke (E) | Presigned/share-token URL | None exist; bytes proxied through authz | T-G2-01, design |
| TH-07 | Stale permissions in the session (E) | JWT with embedded perms | Opaque session; perms read per request | T-G2-05 |
| TH-08 | Grantee escalation: re-share, upgrade (E) | POST share as grantee | `manage` = owner/admin | T-G3-02,03 |
| TH-09 | Managing another user's doc by naming its id (E) | POST/DELETE share, DELETE doc | `manage` checked against the DB owner | T-G4-01..03 |
| TH-10 | Share-id IDOR on revoke (E) | DELETE `/shares/<someone's share id>` | Revoke keyed by (doc, grantee) after the owner check | T-G4-02 |
| TH-11 | Session theft through XSS (S, I) | Inject script | HttpOnly cookie; React escaping; CSP; no user HTML | T-HDR-01, T-UP-04 |
| TH-12 | Stored XSS through uploaded HTML/SVG (E) | Upload + view inline | Allowlist, magic bytes, nosniff, CSP sandbox | T-UP-02,04 |
| TH-13 | CSRF on mutations (T) | Cross-site form/fetch | SameSite=Lax + Origin/Sec-Fetch-Site check | T-AUTH-08 |
| TH-14 | Cross-site triggering of content requests (I, R) | `<img src=/download>` from another site | Fetch-Metadata isolation | T-HDR-02 |
| TH-15 | Brute force / credential stuffing (S) | Password spraying | Rate limit + argon2id | T-AUTH-06 |
| TH-16 | Account enumeration (I) | Login responses/timing | Generic error + dummy hash (signup 409 is an accepted risk) | T-AUTH-02 |
| TH-17 | Session replay after logout / fixation (S) | Reuse an old cookie | Server-side delete; new token per login | T-AUTH-04,05 |
| TH-18 | Mass assignment of role (E) | `role: admin` in signup | Explicit zod schema; role fixed | T-AUTH-07 |
| TH-19 | SQL injection (T, I) | Crafted ids/params | Parameterized Drizzle; uuid validation | T-G1-03 |
| TH-20 | Audit edit/delete through the app (T, R) | Any API | No such code; role grants; triggers; GET-only routes | T-G5-02..05 |
| TH-21 | Audit tampering by a DB-level actor (T, R) | Owner disables trigger + edits | Hash chain + head + verify; **residual:** full chain recompute by the DB owner → mitigation: periodically record the head hash outside the DB | T-G5-06 |
| TH-22 | Missing audit entries (R) | Action without a log | Same-transaction write, fail closed; denials committed separately | T-G5-01,10 |
| TH-23 | Audit loss through cascading deletes (R) | Delete user/doc | No FKs from audit; soft-delete docs | Schema review, T-G1-06 |
| TH-24 | Forged timestamps/actors (R) | Client-supplied fields | Trigger sets time; actor from session | T-G5-09 |
| TH-25 | Reading others' audit logs (I) | `/api/documents/<x>/audit` | `manage` required; scoped queries | T-G5-08, T-G1-04 |
| TH-26 | DB dump exposes files (I) | Leaked backup | AES-256-GCM, key outside the DB, AAD = doc id | T-UP-05 |
| TH-27 | Secrets in the repo (I) | Public repo after deadline | `.gitignore`, env only, history scan | P8.3 |
| TH-28 | DoS through huge uploads (D) | 1 GB POST | 4 MB cap, early Content-Length check | T-UP-01 |
| TH-29 | Race: revoke during an in-flight download (E) | Timing | Transaction snapshot; bounded window; **residual** | Doc |
| TH-30 | Admin overreach (E, R) | Admin reads content | No admin content access; admin actions audited | T-G1-07, T-G4-05 |
| TH-31 | Method confusion (HEAD/OPTIONS) (I, R) | HEAD → side effects | Explicit 405 | T-G1-10 |
| TH-32 | Clickjacking (T) | Framing the app | `frame-ancestors 'self'`, XFO | T-HDR-01 |
| TH-33 | Over-privileged runtime DB credential (E) | App compromise | `trustvault_app` minimal grants; owner never deployed | T-G5-03 |
| TH-34 | Framework caching/prefetch leaks (I) | Static render, prefetch | force-dynamic, `prefetch={false}` | T-G1-09 |

### 8.3 Residual risks to state honestly
- A **view-only** user receives the bytes in order to render them, so screenshots or saving from DevTools cannot be prevented. The server-side guarantee is that the download endpoint and attachment disposition are refused.
- **DB-owner-level tampering** with full chain recomputation is detectable only if the head hash has been recorded externally. Mitigation: the admin page shows the head hash for periodic external recording.
- **In-flight request vs revoke** race window, bounded by a single transaction.
- **Signup enumeration** (409 on an existing email) is accepted for usability.
- **CSP fallback** (if `unsafe-inline` was used).

---

## 9. PROMPTS.md blueprint (human-written, honest)

### 9.1 Required format (≥ 5 entries, ≥ 2 on authz/access control/audit)
```markdown
## 2026-12-06: Revoke endpoint trusted a share id   [authorization]
**What I asked:** "<exact or close paraphrase of your prompt>"
**What the AI produced:** <1–3 lines + file>
**What was wrong:** <specific, e.g. it deleted the share by id without checking the caller owns the document → any user could revoke anyone's share (G4)>
**What I did instead:** <the fix + why>, proven by <test ID>
**Commit:** https://github.com/<you>/<repo>/commit/<sha>
```

### 9.2 Rules
- Write entries **the same day** the event happens, with a real commit link.
- Specific beats polished. Include where **you** were wrong too.
- Never record something that didn't happen. The evaluators can cross-check the commit history.

### 9.3 AI-trap watchlist: verify the AI's output against these and log real hits
| # | Typical confident-but-wrong AI output | Where it would appear | How to catch it |
|---|---|---|---|
| 1 | Auth check only in middleware/proxy | P3–P4 | Search for `getCurrentUser`/`requireUser` in every route |
| 2 | Presigned URL "for performance" | P4 | Ask: "does this URL still work after revoke?" |
| 3 | JWT session with role/permissions | P3 | Look for `jsonwebtoken`/`jose` |
| 4 | `ON DELETE CASCADE` on audit FKs | P2 | Read the generated migration SQL |
| 5 | Audit write wrapped in try/catch, "so logging never breaks the app" | P2–P6 | grep `catch` around `recordAudit` |
| 6 | Denial audited inside a rolled-back transaction | P4 | T-G5-01 on the denied path |
| 7 | Revoke by share id without an ownership check | P5 | T-G4-02 |
| 8 | Trusting `file.type` | P4 | T-UP-02 |
| 9 | `revalidate`/static rendering on document pages | P4 | T-G1-09 |
| 10 | Hash chain using `ORDER BY id` without a lock (forks under concurrency) | P2 | T-G5-07 |
| 11 | `ALTER DEFAULT PRIVILEGES … GRANT ALL` (gives DELETE on audit) | P2 | T-G5-04 |
| 12 | Admin silently given full content access | P4 | T-G1-07 |
| 13 | Synchronous `params.id` in Next 15+ route handlers | P4 | Type errors / build |
| 14 | 403 for strangers (leaks existence) vs 404 | P4 | T-G1-01 |
| 15 | `server-only` breaking Vitest; the "fix" removes `server-only` everywhere | P2 | Use the alias stub instead |

---

## 10. References (read and learn; **do not copy code**)

### 10.1 Security standards
- OWASP Cheat Sheet Series: https://cheatsheetseries.owasp.org/ → *Authorization*, *Insecure Direct Object Reference Prevention*, *Session Management*, *Authentication*, *Password Storage*, *File Upload*, *Logging*, *Cross-Site Request Forgery Prevention*, *Content Security Policy*, *HTTP Headers*, *Threat Modeling*.
- OWASP Top 10 (A01 Broken Access Control): https://owasp.org/Top10/
- OWASP ASVS (access control, session management, logging chapters): https://owasp.org/www-project-application-security-verification-standard/
- STRIDE overview: https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool-threats
- Fetch Metadata resource isolation: https://web.dev/articles/fetch-metadata
- RFC 6266 (Content-Disposition), RFC 8187 (`filename*` encoding)
- CVE-2025-29927 (Next.js middleware authorization bypass): GitHub advisory GHSA-f82v-jwr5-mffw on vercel/next.js

### 10.2 Auth design
- The Copenhagen Book: https://thecopenhagenbook.com/ (sessions, passwords, CSRF)
- Lucia (now a learning resource for writing your own sessions): https://lucia-auth.com/
- `@node-rs/argon2`: https://github.com/napi-rs/node-rs/tree/main/packages/argon2

### 10.3 Framework and platform docs
- Next.js: https://nextjs.org/docs → *Route Handlers*, *Authentication* guide, *Data Security* guide, *Content Security Policy* guide, *Caching*, *Upgrading to 16* (middleware → proxy)
- Drizzle ORM: https://orm.drizzle.team/docs/overview → *PostgreSQL + node-postgres*, *Migrations*, *Custom migrations*, *Transactions*
- node-postgres: https://node-postgres.com/
- PostgreSQL 17 docs: https://www.postgresql.org/docs/current/ → *CREATE TRIGGER*, *PL/pgSQL trigger functions*, *GRANT*, *Explicit Locking (FOR UPDATE)*, *Binary String Functions (`sha256`)*, *CREATE ROLE*
- Neon: https://neon.com/docs → *Branching*, *Manage roles*, *Connection pooling*, *Connect from Vercel*
- Vercel: https://vercel.com/docs → *Functions limitations (request body size)*, *Environment variables*, *Deployment Protection*, *Function regions*
- Playwright API testing: https://playwright.dev/docs/api-testing · Vitest: https://vitest.dev/
- shadcn/ui: https://ui.shadcn.com/docs · Tailwind CSS v4: https://tailwindcss.com/docs · lucide: https://lucide.dev
- `file-type`: https://github.com/sindresorhus/file-type · zod: https://zod.dev
- Conventional Commits: https://www.conventionalcommits.org/
- GitHub Actions Postgres service containers: https://docs.github.com/actions/using-containerized-services/creating-postgresql-service-containers

### 10.4 Repos to study for patterns (reading only)
| Repo | What to learn |
|---|---|
| `OWASP/CheatSheetSeries` | Source of the cheat sheets above |
| `pilcrowonpaper/copenhagen` | Session and CSRF reasoning |
| `lucia-auth/lucia` (docs) | Minimal session schema and validation flow |
| `drizzle-team/drizzle-orm` | Schema and transaction APIs |
| `vercel/next.js` (`examples/`) | Route handler and auth patterns |
| `shadcn-ui/ui` | Component usage |
| `anthropics/skills` → `frontend-design` | UI skill used in P1.4/P7 |

### 10.5 Tools and where to get them
| Tool | Source | Needed for |
|---|---|---|
| Node.js 24 LTS (or ≥ 22) | https://nodejs.org | Everything |
| Git | https://git-scm.com | Commits |
| Neon account | https://neon.com | Database |
| Vercel account | https://vercel.com | Hosting |
| GitHub | https://github.com | Repo + CI |
| Docker Desktop (optional) | already installed | Optional local Postgres |
| OBS Studio / Loom | https://obsproject.com / https://loom.com | Demo video |

---

## 11. Timeline (deadline Fri 11 Dec 2026 09:00)

| Day | Date | Phases | Must-have outcome by end of day |
|---|---|---|---|
| 1 | Sat 5 Dec | P0, P1, P2 | Live URL up; DB migrated; audit immutability proven |
| 2 | Sun 6 Dec | P3, P4 | Auth + upload/view/download/delete live; G1 suite green |
| 3 | Mon 7 Dec | P5, P6 | Share/revoke + audit views live; G2–G5 suites green against prod |
| 4 | Tue 8 Dec | P7 (+ catch-up) | Polished UI; e2e green |
| 5 | Wed 9 Dec | P8 | Prod attack run fully green; secrets scan clean |
| 6 | Thu 10 Dec | P9 (+ P10 review with me) | Docs final; form submitted by evening; repo still private |
| 7 | Fri 11 Dec | after 09:00 | Make repo public |

If behind schedule, cut in this order (lowest value first): P8.6 RLS → admin UI polish → e2e browser test → CSP nonce (fall back to the documented `unsafe-inline`). **Never cut:** G1–G5 tests, THREATS.md, PROMPTS.md, the live deploy.

---

## 12. Final Review Protocol and perfectness scoring (Phase 10)

When you come back to me, I will:
1. **Static review:** read the repo against this plan (§4–§5), check the rules (no authz in middleware, no audit mutations, grants, caching headers, zod everywhere, import boundaries).
2. **Dynamic review:** run the API attack suite against your live URL and the db suite against `dev`, verify the chain, and run the manual checklist §7.3.
3. **Docs review:** THREATS.md rows ↔ real code paths ↔ passing tests; PROMPTS.md format, dates, commit links, honesty signals; README accuracy (no claims of features that don't work).
4. **History review:** commit count and spread, messages, no secrets, no force pushes.
5. Produce a **scorecard**:

| Area | Max | What earns full marks |
|---|---|---|
| Hard gates G1, G2, G4, G5 | pass/fail | Every related test green on prod; no manual bypass found |
| Security (G1, G2, G4 on the deployed system) | 35 | Zero reachable unauthorized paths; no cache/URL leftovers |
| Threat thinking | 15 | ≥ 25 threats, each → code + passing test; honest residual risks |
| Functionality | 15 | All flows end to end on prod, including My/Shared pages and audit views |
| AI-PROMPTS | 15 | ≥ 5 dated, ≥ 2 authz/audit, specific failures, commit links, clearly real |
| Engineering | 10 | Layered structure, migrations, env validation, CI, meaningful tests |
| Docs, deployment, demo | 10 | README + architecture + demo; live URL works for a stranger |

**Perfectness % = (sum of area scores / 100) × gate multiplier** (the multiplier is 0 if any hard gate fails). You also get a severity-ranked fix list (Critical / High / Medium / Low), each mapped to a `P10.x` step.

---

## 13. Self-assessment of this plan

| Section | Self-rating | Known uncertainty |
|---|---|---|
| Problem analysis and hidden requirements | 9.5/10 | — |
| Stack choice | 9/10 | Next.js minor-version API drift → [VERIFY] tags |
| Database and audit design (grants + triggers + chain) | 9.5/10 | Neon pooler + SQL-created role [VERIFY], fallback given |
| Auth design | 9/10 | `@node-rs/argon2` bundling on Vercel [VERIFY], fallback given |
| Authorization design | 9.5/10 | — |
| File handling | 8.5/10 | Chrome PDF rendering under CSP `sandbox` [VERIFY], fallback given |
| Test strategy | 9.5/10 | Admin tests can't run against prod without owner creds (by design) |
| Timeline | 8/10 | Depends on LLM speed and the human's availability for STOP points |
| Overall | **9.2/10** | The main risk is execution discipline: follow §5 strictly |

---

## Appendix A: SQL migrations (paste into the custom migration files)

### A.1 `audit_append_only` (after the init migration)
```sql
-- Single-row chain head. Only the SECURITY DEFINER trigger below touches it.
CREATE TABLE IF NOT EXISTS audit_chain_head (
  id        boolean PRIMARY KEY DEFAULT true CHECK (id),
  last_seq  bigint  NOT NULL,
  last_hash text    NOT NULL
);
INSERT INTO audit_chain_head (id, last_seq, last_hash)
VALUES (true, 0, repeat('0', 64))
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

-- Canonical, unambiguous serialization of an entry (everything except id and hash).
CREATE OR REPLACE FUNCTION audit_entry_payload(e audit_log) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_array(
    e.seq,
    to_char(e.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    e.actor_id, e.actor_email, e.action, e.document_id, e.target_user_id,
    e.outcome, e.ip, e.user_agent, e.details, e.prev_hash
  )::text
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION audit_entry_hash(e audit_log) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT encode(sha256(convert_to(audit_entry_payload(e), 'UTF8')), 'hex')
$$;
--> statement-breakpoint

-- Assigns seq, server time, prev_hash and hash. FOR UPDATE on the head row serializes
-- concurrent inserts, so the chain can never fork.
CREATE OR REPLACE FUNCTION audit_log_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  head audit_chain_head%ROWTYPE;
BEGIN
  SELECT * INTO head FROM audit_chain_head WHERE id = true FOR UPDATE;
  NEW.seq         := head.last_seq + 1;
  NEW.occurred_at := clock_timestamp();
  NEW.prev_hash   := head.last_hash;
  NEW.hash        := audit_entry_hash(NEW);
  UPDATE audit_chain_head SET last_seq = NEW.seq, last_hash = NEW.hash WHERE id = true;
  RETURN NEW;
END $$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION audit_log_reject_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END $$;
--> statement-breakpoint

CREATE TRIGGER audit_log_before_insert
  BEFORE INSERT ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_before_insert();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_reject_mutation();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_reject_mutation();
--> statement-breakpoint

-- Walks the chain: detects edited rows (hash mismatch), deleted middle rows (seq gap /
-- prev_hash mismatch) and deleted tail rows (head mismatch).
CREATE OR REPLACE FUNCTION audit_verify_chain()
RETURNS TABLE (valid boolean, checked bigint, first_invalid_seq bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  r audit_log%ROWTYPE;
  expected_prev text := repeat('0', 64);
  expected_seq  bigint := 1;
  n bigint := 0;
BEGIN
  FOR r IN SELECT * FROM audit_log ORDER BY seq LOOP
    IF r.seq <> expected_seq OR r.prev_hash <> expected_prev OR r.hash <> audit_entry_hash(r) THEN
      RETURN QUERY SELECT false, n, r.seq;
      RETURN;
    END IF;
    expected_prev := r.hash;
    expected_seq  := r.seq + 1;
    n := n + 1;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM audit_chain_head WHERE last_seq = n AND last_hash = expected_prev) THEN
    RETURN QUERY SELECT false, n, n + 1;
    RETURN;
  END IF;
  RETURN QUERY SELECT true, n, NULL::bigint;
END $$;
```
Notes: `sha256(bytea)` is built into PostgreSQL ≥ 11 (no extension needed). The `--> statement-breakpoint` markers are Drizzle's separator; keep them. Verify that the `audit_log` column names match your schema exactly.

### A.2 `app_role_grants`
```sql
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'trustvault_app') THEN
    CREATE ROLE trustvault_app NOLOGIN;   -- LOGIN + password set by scripts/db/set-app-role-password.ts
  END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM trustvault_app;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO trustvault_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE         ON users          TO trustvault_app;
GRANT SELECT, INSERT, DELETE         ON sessions       TO trustvault_app;
GRANT SELECT, INSERT, UPDATE         ON documents      TO trustvault_app;
GRANT SELECT, INSERT, DELETE         ON document_blobs TO trustvault_app;
GRANT SELECT, INSERT, UPDATE         ON shares         TO trustvault_app;
GRANT SELECT, INSERT                 ON audit_log      TO trustvault_app;  -- never UPDATE/DELETE/TRUNCATE
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO trustvault_app;
--> statement-breakpoint
REVOKE ALL ON FUNCTION audit_verify_chain() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION audit_verify_chain() TO trustvault_app;
-- NOTE: no privileges on audit_chain_head or __drizzle_migrations. No ALTER DEFAULT PRIVILEGES.
-- RULE: every future migration that adds a table MUST add its explicit GRANT here (new migration).
```

---

## Appendix B: Key code skeletons (adapt to the exact library versions)

### B.1 `src/lib/env.ts`
```ts
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().url(),
  FILE_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be base64 of 32 bytes'),
  APP_ORIGINS: z
    .string()
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  DATABASE_URL_OWNER: z.string().url().optional(), // scripts/tests only, never on Vercel
});

export const env = schema.parse(process.env);
export const isHttps = env.APP_ORIGINS[0]?.startsWith('https://') ?? false;
```

### B.2 `src/server/db/client.ts`
```ts
import 'server-only';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import { env } from '@/lib/env';

const g = globalThis as unknown as { __tvPool?: Pool };
const pool = g.__tvPool ?? new Pool({ connectionString: env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 });
if (process.env.NODE_ENV !== 'production') g.__tvPool = pool; // avoid pool leaks on dev hot reload

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Executor = Db | Tx;
```

### B.3 Sessions (`src/server/auth/session.ts`, `cookies.ts`, `current-user.ts`)
```ts
import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db, type Executor } from '@/server/db/client';
import { sessions, users } from '@/server/db/schema';
import { isHttps } from '@/lib/env';
import { HttpError } from '@/server/http/errors';

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // absolute lifetime, no sliding
export const COOKIE_NAME = isHttps ? '__Host-tv_session' : 'tv_session';

// 256 bits of CSPRNG entropy; the raw token only ever lives in the user's cookie.
export const newToken = () => randomBytes(32).toString('base64url');
// The DB stores only the hash, so a DB leak cannot be replayed as a session.
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export async function createSession(exec: Executor, userId: string, meta: { ip: string | null; userAgent: string | null }) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await exec.insert(sessions).values({ id: hashToken(token), userId, expiresAt, ip: meta.ip, userAgent: meta.userAgent });
  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true, secure: isHttps, sameSite: 'lax', path: '/', expires: expiresAt,
  });
}

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token || token.length > 100) return null;
  const id = hashToken(token);
  const [row] = await db
    .select({ expiresAt: sessions.expiresAt, user: { id: users.id, email: users.email, role: users.role } })
    .from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id)).limit(1);
  if (!row) return null;
  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }
  return row.user; // role read fresh from the DB on every request
});

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new HttpError(401, 'unauthenticated');
  return u;
}
```

### B.4 Authorization (`authz/policy.ts`, `authz/resolve-access.ts`)
```ts
// policy.ts (pure, exhaustively unit-tested)
export type Capability = 'read_metadata' | 'view' | 'download' | 'manage';
export type Access = { isOwner: boolean; isAdmin: boolean; share: 'view' | 'download' | null };

export function can(a: Access, cap: Capability): boolean {
  switch (cap) {
    case 'manage':        return a.isOwner || a.isAdmin;
    case 'download':      return a.isOwner || a.share === 'download';
    case 'view':          return a.isOwner || a.share === 'view' || a.share === 'download';
    case 'read_metadata': return a.isOwner || a.isAdmin || a.share !== null;
  }
}
export const hasAnyRelationship = (a: Access) => a.isOwner || a.isAdmin || a.share !== null;

// resolve-access.ts (one query; the active share only; deleted docs invisible)
export async function resolveAccess(exec: Executor, actor: Actor, documentId: string) {
  if (!isUuid(documentId)) return null;
  const [row] = await exec
    .select({ doc: documents, share: shares.permission })
    .from(documents)
    .leftJoin(shares, and(
      eq(shares.documentId, documents.id),
      eq(shares.granteeId, actor.id),
      isNull(shares.revokedAt),            // revoked shares never count
    ))
    .where(and(eq(documents.id, documentId), isNull(documents.deletedAt)))
    .limit(1);
  if (!row) return null;
  const access: Access = { isOwner: row.doc.ownerId === actor.id, isAdmin: actor.role === 'admin', share: row.share ?? null };
  return hasAnyRelationship(access) ? { doc: row.doc, access } : null; // null → 404
}
```

### B.5 Content read with audit (`services/documents.ts`)
```ts
export async function readDocumentContent(actor: Actor, documentId: string, mode: 'view' | 'download', meta: Meta) {
  const result = await db.transaction(async (tx) => {
    const r = await resolveAccess(tx, actor, documentId);
    if (!r) return { kind: 'not_found' as const };
    if (!can(r.access, mode)) return { kind: 'forbidden' as const };
    // Audit first, in the same transaction: if this insert fails, no bytes are served.
    await recordAudit(tx, { actor, action: mode === 'view' ? 'document.view' : 'document.download', documentId, outcome: 'success', meta });
    const [blob] = await tx.select().from(documentBlobs).where(eq(documentBlobs.documentId, documentId)).limit(1);
    if (!blob) throw new Error('blob missing'); // rolls back the audit entry too
    return { kind: 'ok' as const, doc: r.doc, bytes: decryptFile(blob, documentId) };
  });
  if (result.kind !== 'ok') {
    // Recorded OUTSIDE the transaction above, so it is committed, not rolled back.
    await recordAudit(db, {
      actor, action: 'access.denied', outcome: 'denied', meta,
      documentId: isUuid(documentId) ? documentId : null,
      details: { attempted: mode, reason: result.kind, ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }) },
    });
  }
  return result;
}
```

### B.6 `recordAudit` (`services/audit.ts`)
```ts
export async function recordAudit(exec: Executor, e: AuditInput) {
  // No try/catch on purpose: a failed audit write must fail the surrounding action (fail closed).
  await exec.insert(auditLog).values({
    actorId: e.actor?.id ?? null,
    actorEmail: e.actor?.email ?? e.actorEmail ?? null,
    action: e.action,
    documentId: e.documentId ?? null,
    targetUserId: e.targetUserId ?? null,
    outcome: e.outcome,
    ip: e.meta.ip,
    userAgent: e.meta.userAgent,
    details: e.details ?? {},
    // seq, occurred_at, prev_hash, hash are set by the DB trigger and cannot be forged
  });
}
```

### B.7 `http/content-response.ts`
```ts
export function contentResponse(bytes: Uint8Array, doc: { filename: string; mimeType: string }, disposition: 'inline' | 'attachment') {
  const isPdf = doc.mimeType === 'application/pdf';
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': doc.mimeType === 'text/plain' ? 'text/plain; charset=utf-8' : doc.mimeType,
      'Content-Length': String(bytes.byteLength),
      'Content-Disposition': contentDisposition(disposition, doc.filename),
      'Cache-Control': 'private, no-store, max-age=0',   // never cached → revoke is immediate
      'Pragma': 'no-cache',
      'Vary': 'Cookie',
      'X-Content-Type-Options': 'nosniff',
      // sandbox: even if something slipped through, it can't run script on our origin.
      'Content-Security-Policy': isPdf
        ? "default-src 'none'; frame-ancestors 'self'"           // [VERIFY] Chrome PDF viewer
        : "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'self'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
      // deliberately no Accept-Ranges: one request = one audit entry
    },
  });
}

function contentDisposition(type: 'inline' | 'attachment', name: string) {
  const ascii = name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
```

### B.8 Route handler shape (every API route follows this)
```ts
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertFetchMetadataAllowed(req);        // content routes only
    const actor = await requireUser();      // 401 if no valid session
    const { id } = await params;
    const r = await readDocumentContent(actor, id, 'download', requestMeta(req));
    if (r.kind === 'not_found') return json({ error: 'not_found' }, 404);
    if (r.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return contentResponse(r.bytes, r.doc, 'attachment');
  } catch (e) {
    return toResponse(e);                   // maps HttpError; everything else → 500 generic
  }
}
export function HEAD() { return new Response(null, { status: 405 }); }
```

---

## Appendix C: Minimal design brief (input for the frontend-design skill)

- **Direction:** *refined minimalism, "quiet confidence."* It should feel like a calm, precise security tool. No gradients, no glassmorphism, no illustrations, no emoji in the UI.
- **Palette:** shadcn **zinc** neutrals; one accent, **emerald-600** (light) / **emerald-500** (dark), used only for primary actions and "secure/valid" states; red-600 only for destructive actions and errors. Light and dark via `prefers-color-scheme`.
- **Type:** Geist Sans (Next default) for UI, Geist Mono for hashes/ids/timestamps. Scale: 12/14/16/20/24/30. Headings semibold, body regular, tight tracking on headings.
- **Layout:** max width 1024 px (`max-w-5xl`), 16 px side gutter on mobile, 8-pt spacing, generous whitespace, 1 px borders (`border-border`) instead of shadows, radius `md`.
- **Components:** Button (primary/outline/ghost/destructive), Input, Select, Table, Tabs, Dialog, AlertDialog (confirm revoke/delete), Badge (Owner = solid; Download = secondary; View = outline; outcome badges), Skeleton, Sonner toasts, Tooltip (full UTC timestamp).
- **Key screens:** header with wordmark + nav + user menu; documents table with an empty state ("No documents yet. Upload your first file."); a detail page split into a left preview and a right side panel (access, share, audit) that stacks on mobile; the audit table in a monospace-accented, dense layout; an admin integrity card with a big ✓/✗ state.
- **Microcopy:** short and explicit about security, e.g. "Only you can see this until you share it." · "Revoking takes effect immediately." · "Audit entries can't be edited or deleted."
- **Accessibility:** visible focus rings, labels on every input, contrast ≥ 4.5:1, every action usable by keyboard, `aria-live` for toasts.
- **Don'ts:** don't hide security enforcement behind UI only, don't show other users' data in client bundles, no client-side permission logic beyond show/hide.

---

## Appendix D: Human checklist (one page)

- [ ] Neon project (Singapore or US East), branches `main` + `dev`, both **owner direct** URLs copied
- [ ] Private, empty GitHub repo URL
- [ ] Vercel account linked to GitHub
- [ ] Git identity configured
- [ ] Gave the LLM the P0.1 inputs
- [ ] P1.7 imported the repo into Vercel, gave the production URL
- [ ] P2.6 set Vercel env vars (`DATABASE_URL` = app role pooled, `FILE_ENCRYPTION_KEY`, `APP_ORIGINS`) and redeployed
- [ ] P6.3 named the admin email
- [ ] PROMPTS.md entries written as things happened (≥ 5, ≥ 2 authz/audit, commit links)
- [ ] P9.6 tested on another device in a private window on mobile data
- [ ] Rotated the Neon owner passwords after the build
- [ ] Submitted the form on Thu 10 Dec (evening)
- [ ] Made the repo public **after** Fri 11 Dec 09:00
- [ ] Came back for the Phase 10 review
