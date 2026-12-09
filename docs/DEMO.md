# TrustVault — 5-minute demo script

**Before you present:** run `npm run demo:seed` once (see README → _Demo data for presentations_). It creates the accounts below with documents, shares and audit history. Passwords are in `manuals/demo-accounts.local.md` on your machine (never committed).

| Account                    | Persona                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| `priya.sharma@example.com` | Head of Legal: owns the NDA, the merger term sheet and the board minutes |
| `marcus.lee@example.com`   | Finance Director: owns the forecast CSV, the budget PDF and a chart PNG  |
| `elena.garcia@example.com` | Board member: recipient only                                             |
| `sam.okafor@example.com`   | External auditor: was given access to the board minutes, then revoked    |
| `jordan.kim@example.com`   | Outsider: no shares, used live in this script                            |

Setup: two browser windows side by side. **Window 1** (normal) logged in as **Priya**. **Window 2** (private) logged in as **Jordan**, with DevTools → Network open. Live URL: https://trustvault-mcp8.vercel.app

| Time | Step                                                                                                                           | Say / show                                                                                                                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00 | Priya: **Documents** list → search "nda", filter by type                                                                       | "Sessions are server-side: an opaque cookie whose SHA-256 is stored in the DB; passwords use Argon2id. This list is private to Priya."                                                                       |
| 0:30 | Priya: open **Merger-Term-Sheet-DRAFT.pdf** → **Details** tab                                                                  | "The type comes from the magic bytes, not the browser. The file is AES-256-GCM encrypted at rest. Here is its SHA-256." Show the **Access** tab: only Marcus has access.                                     |
| 0:50 | Jordan: paste the term sheet URL from Priya's address bar                                                                      | **404**, the same as a random id. "Strangers can't even tell the document exists."                                                                                                                           |
| 1:10 | Priya: open **NDA-Acme-Corp-2026.pdf** → Access → User email `jordan.kim@example.com`, Permission **View** → **Share**         | Jordan: **Shared** shows it as _View only_. The preview loads, and there is no Download button.                                                                                                              |
| 1:40 | Jordan: in DevTools, paste `fetch(location.pathname.replace('/documents','/api/documents') + '/download').then(r => r.status)` | **403**. "Hiding the button isn't the control; the server refuses."                                                                                                                                          |
| 2:10 | Priya: switch Jordan to **View & download**                                                                                    | Jordan downloads → `200`, attachment.                                                                                                                                                                        |
| 2:30 | Priya: **Revoke** Jordan and confirm                                                                                           | Jordan: reload → **404**. Re-run the fetch → **404**. "There's no presigned URL or cache; the very next request is checked against the DB."                                                                  |
| 3:10 | Terminal: `curl -i https://trustvault-mcp8.vercel.app/api/documents/<id>` (no cookie)                                          | **401**. Add `-H "x-middleware-subrequest: middleware"` → still **401** (no authz in middleware).                                                                                                            |
| 3:30 | Priya: NDA → **Audit** tab, then the **Audit** page with Action = `access.denied`                                              | Each entry is a sentence with its action code. Seeded denials: Marcus's download of a view-only file (403), Jordan probing the term sheet, Sam right after revocation, plus the denials from this demo.      |
| 4:00 | Terminal: `curl -i -X DELETE https://trustvault-mcp8.vercel.app/api/audit`                                                     | **405**. "The app has no edit or delete path. The DB role can't UPDATE/DELETE, and triggers block even the owner."                                                                                           |
| 4:20 | Admin account: **Admin → Verify integrity**                                                                                    | "Audit chain is intact" · entries checked · head hash with Copy. "Any edit breaks the SHA-256 chain. We record the head hash externally."                                                                    |
| 4:45 | Wrap up                                                                                                                        | G1 server-side checks + uniform 404 · G2 live DB check per request · G4 manage = owner/admin · G5 grants + triggers + hash chain, fail-closed. `npx playwright test --project api` runs the attacks on prod. |

## Optional extras if asked

- Resize the browser to phone width: the sidebar becomes a bottom tab bar, dialogs become bottom sheets.
- Show `tests/security/g2-revocation.spec.ts` (revoke then immediate replay, no sleep).
- Show `src/server/authz/policy.ts` (the whole policy fits on one screen) and `resolve-access.ts` (one SQL query).
- `npm run audit:verify:prod` from the terminal.

## Notes

- The seed logs one failed login for Priya per run. Five failures in 15 minutes lock her login for 15 minutes, so don't run it repeatedly right before presenting.
- To reset Jordan for another rehearsal, revoke his share on the NDA (the script ends that way anyway).

## Recording

Record with OBS or Loom (≤ 5 min). If you record one, put the link at the top of `README.md`.
