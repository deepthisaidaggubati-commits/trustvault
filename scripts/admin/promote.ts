import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Client } from 'pg';
import { z } from 'zod';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

const emailSchema = z.string().trim().toLowerCase().email().max(254);

async function main() {
  const ownerUrl = process.env.DATABASE_URL_OWNER;
  if (!ownerUrl) {
    throw new Error('DATABASE_URL_OWNER is required');
  }

  const rawEmail = process.argv[2];
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) {
    throw new Error('Usage: npm run admin:promote:prod -- <email>');
  }

  const email = parsed.data;
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    // Role promotion is restricted to this owner-privileged CLI; no API or UI route can set role='admin'.
    const res = await client.query<{ id: string }>(
      "UPDATE users SET role = 'admin' WHERE email = $1 RETURNING id",
      [email],
    );
    if (res.rowCount !== 1) {
      throw new Error(`User not found: ${email}`);
    }
    console.log('promoted');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'failed');
  process.exit(1);
});
