import { randomBytes } from 'node:crypto';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '@/server/db/client';
import { signupUser } from '@/server/services/users';
import { PROMOTE_ACTOR, promoteToAdmin } from '../../scripts/admin/promote';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

describe('admin promotion is audited (T-G5-11)', () => {
  let owner: Client;

  beforeAll(async () => {
    const ownerUrl = process.env.DATABASE_URL_OWNER;
    if (!ownerUrl) throw new Error('DATABASE_URL_OWNER is required');
    owner = new Client({ connectionString: ownerUrl });
    await owner.connect();
  });

  afterAll(async () => {
    await owner?.end();
    await pool.end();
  });

  it('T-G5-11: promotion writes exactly one user.role_change entry in the chain; repeat is a no-op', async () => {
    const email = `db-promote-${randomBytes(6).toString('hex')}@example.test`;
    const { user } = await signupUser(
      email,
      `Promote!${randomBytes(12).toString('base64url')}`,
      {
        ip: '127.0.0.1',
        userAgent: 'vitest-db',
      },
    );

    const entriesFor = async () =>
      (
        await owner.query<{
          actor_email: string;
          details: Record<string, string>;
          hash: string;
        }>(
          "SELECT actor_email, details, hash FROM audit_log WHERE action = 'user.role_change' AND target_user_id = $1",
          [user.id],
        )
      ).rows;

    expect(await promoteToAdmin(owner, email)).toBe('promoted');

    const role = await owner.query<{ role: string }>(
      'SELECT role FROM users WHERE id = $1',
      [user.id],
    );
    expect(role.rows[0]?.role).toBe('admin');

    const entries = await entriesFor();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.actor_email).toBe(PROMOTE_ACTOR);
    expect(entries[0]?.details).toMatchObject({ from: 'user', to: 'admin' });
    expect(entries[0]?.hash).toMatch(/^[0-9a-f]{64}$/);

    // Promoting again changes nothing and must not write a second entry.
    expect(await promoteToAdmin(owner, email)).toBe('already_admin');
    expect(await entriesFor()).toHaveLength(1);

    const chain = await owner.query<{ valid: boolean }>(
      'SELECT valid FROM audit_verify_chain()',
    );
    expect(chain.rows[0]?.valid).toBe(true);
  });

  it('T-G5-11: unknown email changes nothing', async () => {
    await expect(
      promoteToAdmin(
        owner,
        'nobody-' + randomBytes(4).toString('hex') + '@example.test',
      ),
    ).rejects.toThrow('User not found');
  });
});
