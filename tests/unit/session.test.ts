import { afterEach, describe, expect, it, vi } from 'vitest';

const VALID_KEY = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

describe('sessions and cookies (P3.2)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('generates 256-bit unique base64url tokens and stores only their SHA-256 hash', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', VALID_KEY);
    vi.stubEnv('APP_ORIGINS', 'http://localhost:3100');
    vi.resetModules();

    const { createSession, hashToken, newToken, SESSION_TTL_MS } =
      await import('@/server/auth/session');

    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const t = newToken();
      expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Buffer.from(t, 'base64url').length).toBe(32);
      seen.add(t);
    }
    expect(seen.size).toBe(100);

    let insertedValues: Record<string, unknown> | undefined;
    const mockExec = {
      insert: () => ({
        values: async (vals: Record<string, unknown>) => {
          insertedValues = vals;
        },
      }),
    };

    const before = Date.now();
    const { token, expiresAt } = await createSession(
      mockExec as never,
      'user-uuid-1',
      {
        ip: '127.0.0.1',
        userAgent: 'vitest',
      },
    );
    const after = Date.now();

    expect(insertedValues).toBeDefined();
    expect(insertedValues?.id).toBe(hashToken(token));
    expect(insertedValues?.id).not.toBe(token);
    expect(insertedValues?.id).toMatch(/^[0-9a-f]{64}$/);
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + SESSION_TTL_MS - 1000,
    );
    expect(expiresAt.getTime()).toBeLessThanOrEqual(
      after + SESSION_TTL_MS + 1000,
    );
  });

  it('uses __Host- cookie prefix and Secure=true when APP_ORIGINS is HTTPS', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', VALID_KEY);
    vi.stubEnv('APP_ORIGINS', 'https://trustvault-mcp8.vercel.app');
    vi.resetModules();

    const { COOKIE_NAME, sessionCookieOptions } =
      await import('@/server/auth/cookies');
    expect(COOKIE_NAME).toBe('__Host-tv_session');
    const opts = sessionCookieOptions(new Date(Date.now() + 60_000));
    expect(opts.httpOnly).toBe(true);
    expect(opts.secure).toBe(true);
    expect(opts.sameSite).toBe('lax');
    expect(opts.path).toBe('/');
  });
});
