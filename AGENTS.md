# AGENTS.md — Rules for Coding Agents on TrustVault

Full plan: [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
Source of truth: [docs/problem-statement.md](docs/problem-statement.md)
Progress ledger: [docs/PROGRESS.md](docs/PROGRESS.md)

## Architecture Rule (Lint-Enforced)
- Files under `src/app/**` and `src/components/**` may **NOT** import `@/server/db/*` or `@/server/authz/*`.
- Pages (Server Components) and Route Handlers (`/api/*`) must reach data only through `src/server/services/*`.
- Every file in `src/server/` must start with `import 'server-only';`.

## MUST
1. **M1 — Ask first.** Never invent URLs, credentials, or STOP-point inputs.
2. **M2 — Server-side authz everywhere.** Every service function takes an `actor` and calls `resolveAccess()` + `can()` before touching any document, share, blob, or document audit.
3. **M3 — Audit in the same transaction** as the action it records. Never wrap `recordAudit()` in `try/catch` (fail closed). Record denials in a separate statement *outside* the rolled-back transaction.
4. **M4 — No caching** of user-specific data: `export const dynamic = 'force-dynamic'`, `export const runtime = 'nodejs'`, `Cache-Control: private, no-store, max-age=0`, `Vary: Cookie`, `prefetch={false}` on document links.
5. **M5 — Validate all input with zod** (body, params, query). Unknown keys must be stripped (never `.passthrough()`).
6. **M6 — One step = one commit = one push**, after verification passes. Use Conventional Commits with `Refs: <StepID>` and the human's git identity (no Co-authored-by trailer).
7. **M7 — Update `docs/PROGRESS.md`** in the same commit as each step.
8. **M8 — Update `THREATS.md`** whenever you add or change a security control or test.
9. **M9 — Write "why" comments** on every security-relevant line.
10. **M10 — Show real evidence.** Paste actual command outputs in phase reports; never claim passing without running.
11. **M11 — Windows-compatible.** npm scripts must work in PowerShell (`dotenv-cli`, `tsx`; no bash-only syntax).

## MUST NOT
1. **N1** — No authz only in `middleware.ts` / `proxy.ts`, client code, or hidden UI.
2. **N2** — No presigned URLs, public blob URLs, share tokens, or magic links.
3. **N3** — No JWT sessions and no permissions stored in cookies or tokens.
4. **N4** — No `UPDATE`/`DELETE` on `audit_log` anywhere in code; no `ON DELETE CASCADE` into `audit_log`; no `ALTER DEFAULT PRIVILEGES` granting `DELETE`.
5. **N5** — Do not trust client-supplied `file.type` or filename.
6. **N6** — Do not commit `.env*` (except `.env.example`), connection strings, keys, or tokens. Always check `git status` before committing.
7. **N7** — No `git push --force`, history rewriting, squashing, amending pushed commits, or fake dates.
8. **N8** — No out-of-scope features (`§2.3 Won't`) or unapproved dependencies.
9. **N9** — Never weaken, skip (`.skip`), or delete a failing test to make CI green.
10. **N10** — Do not copy code from external repositories.
11. **N11** — Do not write `PROMPTS.md` entries on the user's behalf. Only surface factual draft notes of real mistakes for the user to record.
12. **N12** — Never put `DATABASE_URL_OWNER` in Vercel.

## Session-Start Protocol
1. Read `AGENTS.md`, `docs/PROGRESS.md`, and the plan section for the next unfinished step.
2. Run `git status`, `git pull`, `git log --oneline -5`.
3. Run `npm run lint; npm run typecheck; npm run test:unit` (once available) to verify a green baseline.
4. Continue from the first unfinished step; never redo a `done` step (open a `<Step>-fix1` row if a fix is needed).

## Step Protocol
Implement -> Verify -> Update `docs/PROGRESS.md` (+ `THREATS.md`) -> `git add -A` -> inspect staged files -> commit (`Refs: Px.y`) -> `git push` -> short report.

## 🛑 STOP Points (Wait for the Human)
- **P0.1**: Repo URL, Neon URLs, region, git identity, co-author preference.
- **P1.7**: Vercel project imported & production URL provided.
- **P2.6**: Production env vars entered in Vercel & redeployed.
- **P6.3**: Email of the account to promote to admin.
- **End of each phase**: Prompt human to add real `PROMPTS.md` entries.
- **P9.4**: Human finalizes `PROMPTS.md`.
- **P9.7**: Human makes repo public **only after** 2026-12-11 09:00.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
