import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desc, eq } from 'drizzle-orm';
import { db, pool } from '@/server/db/client';
import { auditLog } from '@/server/db/schema';
import { recordAudit } from '@/server/services/audit';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

describe('audit_log immutability and hash chain (G5)', () => {
  let appClient: Client;
  let ownerClient: Client;

  beforeAll(async () => {
    const appUrl = process.env.DATABASE_URL;
    const ownerUrl = process.env.DATABASE_URL_OWNER;
    if (!appUrl || !ownerUrl) {
      throw new Error(
        'DATABASE_URL and DATABASE_URL_OWNER are required for db tests',
      );
    }
    appClient = new Client({ connectionString: appUrl });
    ownerClient = new Client({ connectionString: ownerUrl });
    await appClient.connect();
    await ownerClient.connect();

    // Ensure at least one audit row exists for UPDATE/DELETE/TRUNCATE/tamper tests.
    await recordAudit(db, {
      actorEmail: 'audit-test-seed@example.test',
      action: 'user.login_failed',
      outcome: 'failure',
      meta: { ip: '127.0.0.1', userAgent: 'vitest' },
      details: { reason: 'seed' },
    });
  });

  afterAll(async () => {
    await appClient?.end();
    await ownerClient?.end();
    await pool.end();
  });

  it('T-G5-03: app role UPDATE on audit_log fails with 42501 permission denied', async () => {
    await expect(
      appClient.query('UPDATE audit_log SET action = action'),
    ).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('T-G5-04: app role DELETE and TRUNCATE on audit_log fail with permission denied', async () => {
    await expect(
      appClient.query('DELETE FROM audit_log'),
    ).rejects.toMatchObject({
      code: '42501',
    });
    await expect(appClient.query('TRUNCATE audit_log')).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('T-G5-05: owner role UPDATE and DELETE on audit_log are blocked by triggers', async () => {
    await expect(
      ownerClient.query(
        "UPDATE audit_log SET details = '{}'::jsonb WHERE seq = 1",
      ),
    ).rejects.toThrow(/audit_log is append-only/);

    await expect(
      ownerClient.query('DELETE FROM audit_log WHERE seq = 1'),
    ).rejects.toThrow(/audit_log is append-only/);
  });

  it('T-G5-06: tampering with triggers disabled is detected by audit_verify_chain()', async () => {
    // Run inside a rolled-back transaction so the database's live chain remains valid.
    await ownerClient.query('BEGIN');
    try {
      const inserted = await ownerClient.query<{ seq: string }>(
        `INSERT INTO audit_log (actor_email, action, outcome, details)
         VALUES ('tamper-target@example.test', 'user.login_failed', 'failure', '{"ok":true}'::jsonb)
         RETURNING seq`,
      );
      const targetSeq = Number(inserted.rows[0]?.seq);
      expect(targetSeq).toBeGreaterThan(0);

      await ownerClient.query(
        'ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_update_delete',
      );
      await ownerClient.query(
        `UPDATE audit_log SET details = '{"tampered":true}'::jsonb WHERE seq = $1`,
        [targetSeq],
      );
      await ownerClient.query(
        'ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_update_delete',
      );

      const verify = await ownerClient.query<{
        valid: boolean;
        checked: string;
        first_invalid_seq: string | null;
      }>('SELECT * FROM audit_verify_chain()');

      expect(verify.rows[0]?.valid).toBe(false);
      expect(Number(verify.rows[0]?.first_invalid_seq)).toBe(targetSeq);
    } finally {
      await ownerClient.query('ROLLBACK');
    }

    const postRollback = await appClient.query<{ valid: boolean }>(
      'SELECT * FROM audit_verify_chain()',
    );
    expect(postRollback.rows[0]?.valid).toBe(true);
  });

  it('T-G5-07: 50 concurrent inserts produce contiguous seq numbers and a valid chain', async () => {
    const beforeHead = await ownerClient.query<{ last_seq: string }>(
      'SELECT last_seq FROM audit_chain_head WHERE id = true',
    );
    const startSeq = Number(beforeHead.rows[0]?.last_seq ?? 0);

    await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        recordAudit(db, {
          actorEmail: `concurrent-${i}@example.test`,
          action: 'user.login_failed',
          outcome: 'failure',
          meta: { ip: '127.0.0.1', userAgent: 'vitest-concurrent' },
          details: { idx: i },
        }),
      ),
    );

    const afterHead = await ownerClient.query<{ last_seq: string }>(
      'SELECT last_seq FROM audit_chain_head WHERE id = true',
    );
    expect(Number(afterHead.rows[0]?.last_seq)).toBe(startSeq + 50);

    const rows = await ownerClient.query<{ seq: string }>(
      'SELECT seq FROM audit_log WHERE seq > $1 AND seq <= $2 ORDER BY seq ASC',
      [startSeq, startSeq + 50],
    );
    expect(rows.rows.map((r) => Number(r.seq))).toEqual(
      Array.from({ length: 50 }, (_, i) => startSeq + 1 + i),
    );

    const verify = await appClient.query<{ valid: boolean }>(
      'SELECT * FROM audit_verify_chain()',
    );
    expect(verify.rows[0]?.valid).toBe(true);
  });

  it('T-G5-09: inserting with forged occurred_at is overwritten with server clock_timestamp()', async () => {
    const marker = `forged-ts-${Date.now()}`;
    await db.insert(auditLog).values({
      actorEmail: marker,
      action: 'user.login_failed',
      outcome: 'failure',
      occurredAt: new Date('1999-01-01T00:00:00Z'),
      details: { marker },
    });

    const [row] = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.actorEmail, marker))
      .orderBy(desc(auditLog.seq))
      .limit(1);

    expect(row).toBeDefined();
    expect(row!.occurredAt.getUTCFullYear()).toBeGreaterThanOrEqual(2026);
    expect(row!.seq).toBeGreaterThan(0);
    expect(row!.hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
