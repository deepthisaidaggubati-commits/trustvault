import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { pathToFileURL } from 'node:url';
import { type Client as PgClient, Client } from 'pg';
import { z } from 'zod';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

const emailSchema = z.string().trim().toLowerCase().email().max(254);

// Recorded as actor_email on the audit row: the CLI runs as the DB owner, not as an app user.
export const PROMOTE_ACTOR = 'cli:scripts/admin/promote.ts';

export type PromoteResult = 'promoted' | 'already_admin';

export async function promoteToAdmin(
  client: PgClient,
  rawEmail: string,
): Promise<PromoteResult> {
  const email = emailSchema.parse(rawEmail);

  // Role change and its audit entry commit together or not at all (same rule as M3):
  // there is never an admin whose promotion is missing from the audit trail.
  await client.query('BEGIN');
  try {
    const found = await client.query<{ id: string; role: string }>(
      'SELECT id, role FROM users WHERE email = $1 FOR UPDATE',
      [email],
    );
    const user = found.rows[0];
    if (!user) {
      throw new Error(`User not found: ${email}`);
    }
    if (user.role === 'admin') {
      await client.query('ROLLBACK');
      return 'already_admin';
    }

    // Role promotion is restricted to this owner-privileged CLI; no API or UI route can set role='admin'.
    await client.query("UPDATE users SET role = 'admin' WHERE id = $1", [
      user.id,
    ]);

    // No try/catch around the audit insert: if it fails, the promotion rolls back (fail closed).
    // seq, occurred_at, prev_hash and hash are assigned by the audit_log trigger, so the
    // entry joins the hash chain exactly like app-written entries.
    await client.query(
      `INSERT INTO audit_log (actor_id, actor_email, action, target_user_id, outcome, details)
       VALUES (NULL, $1, 'user.role_change', $2, 'success', $3::jsonb)`,
      [
        PROMOTE_ACTOR,
        user.id,
        JSON.stringify({ email, from: user.role, to: 'admin' }),
      ],
    );

    await client.query('COMMIT');
    return 'promoted';
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function main() {
  const ownerUrl = process.env.DATABASE_URL_OWNER;
  if (!ownerUrl) {
    throw new Error('DATABASE_URL_OWNER is required');
  }

  const rawEmail = process.argv[2];
  if (!emailSchema.safeParse(rawEmail).success) {
    throw new Error('Usage: npm run admin:promote:prod -- <email>');
  }

  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    console.log(await promoteToAdmin(client, rawEmail!));
  } finally {
    await client.end();
  }
}

// Run only when executed as a CLI, so tests can import promoteToAdmin().
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : 'failed');
    process.exit(1);
  });
}
