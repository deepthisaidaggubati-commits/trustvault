import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Client } from 'pg';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

async function main() {
  const connectionString =
    process.env.DATABASE_URL_OWNER ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL_OWNER or DATABASE_URL is required');
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    const verifyRes = await client.query<{
      valid: boolean;
      checked: string;
      first_invalid_seq: string | null;
    }>(
      'SELECT valid, checked::text AS checked, first_invalid_seq::text AS first_invalid_seq FROM audit_verify_chain()',
    );
    const row = verifyRes.rows[0];
    if (!row) {
      throw new Error('audit_verify_chain() returned no rows');
    }

    const headRes = await client.query<{ hash: string }>(
      'SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1',
    );
    const headHash = headRes.rows[0]?.hash ?? '0'.repeat(64);

    const summary = {
      valid: Boolean(row.valid),
      checked: Number(row.checked),
      firstInvalidSeq:
        row.first_invalid_seq !== null ? Number(row.first_invalid_seq) : null,
      headHash,
    };

    console.log(JSON.stringify(summary));
    if (!summary.valid) {
      process.exit(1);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'failed');
  process.exit(1);
});
