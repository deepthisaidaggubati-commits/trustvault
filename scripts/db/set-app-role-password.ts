import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Client } from 'pg';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

async function main() {
  const ownerUrl = process.env.DATABASE_URL_OWNER;
  const appPassword = process.env.APP_DB_PASSWORD;

  if (!ownerUrl) {
    throw new Error('DATABASE_URL_OWNER is required');
  }
  if (!appPassword || appPassword.length < 16) {
    throw new Error('APP_DB_PASSWORD must be set (at least 16 chars)');
  }

  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    // Use pg's escapeLiteral because ALTER ROLE PASSWORD does not accept bind parameters.
    const escapedPassword = client.escapeLiteral(appPassword);
    await client.query(
      `ALTER ROLE trustvault_app WITH LOGIN PASSWORD ${escapedPassword}`,
    );
    console.log('ok');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'failed');
  process.exit(1);
});
