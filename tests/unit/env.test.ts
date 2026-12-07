import { afterEach, describe, expect, it, vi } from 'vitest';

const VALID_KEY = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='; // 32 zero bytes in base64

describe('env validation', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('parses valid environment variables and derives isHttps', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', VALID_KEY);
    vi.stubEnv(
      'APP_ORIGINS',
      'https://trustvault-mcp8.vercel.app, http://localhost:3000',
    );

    vi.resetModules();
    const { env, isHttps } = await import('@/lib/env');
    expect(env.APP_ORIGINS).toEqual([
      'https://trustvault-mcp8.vercel.app',
      'http://localhost:3000',
    ]);
    expect(isHttps).toBe(true);
  });

  it('rejects FILE_ENCRYPTION_KEY that does not decode to 32 bytes', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', 'short');
    vi.stubEnv('APP_ORIGINS', 'http://localhost:3000');

    vi.resetModules();
    await expect(import('@/lib/env')).rejects.toThrow(/FILE_ENCRYPTION_KEY/);
  });

  it('rejects empty APP_ORIGINS', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', VALID_KEY);
    vi.stubEnv('APP_ORIGINS', ' , ');

    vi.resetModules();
    await expect(import('@/lib/env')).rejects.toThrow(/APP_ORIGINS/);
  });

  it('defers module-load validation during phase-production-build when runtime vars are absent, and still fails when read', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build');
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('FILE_ENCRYPTION_KEY', '');
    vi.stubEnv('APP_ORIGINS', '');

    vi.resetModules();
    const { env, isHttps } = await import('@/lib/env');
    expect(isHttps).toBe(false);
    expect(() => env.DATABASE_URL).toThrow(/Invalid environment configuration/);
  });
});
