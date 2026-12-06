import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  auditQuerySchema,
  isUuid,
  sharePermissionSchema,
  signupSchema,
} from '@/lib/validation';

const VALID_KEY = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

describe('validation and security helpers (P3.3)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('normalizes email, enforces password length, and strips unknown keys like role', () => {
    const parsed = signupSchema.parse({
      email: '  Alice@Example.COM ',
      password: 'correct-horse-battery',
      role: 'admin',
    });

    expect(parsed).toEqual({
      email: 'alice@example.com',
      password: 'correct-horse-battery',
    });
    expect('role' in parsed).toBe(false);

    expect(
      signupSchema.safeParse({ email: 'a@b.com', password: 'short' }).success,
    ).toBe(false);
    expect(isUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isUuid('../etc/passwd')).toBe(false);
    expect(sharePermissionSchema.safeParse('owner').success).toBe(false);
  });

  it('enforces Origin allowlist and Sec-Fetch-Site on mutations', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', VALID_KEY);
    vi.stubEnv(
      'APP_ORIGINS',
      'http://localhost:3100,https://trustvault-mcp8.vercel.app',
    );
    vi.resetModules();

    const { assertSameOriginForMutation } =
      await import('@/server/security/origin');

    expect(() =>
      assertSameOriginForMutation(
        new Request('http://localhost:3100/api/auth/login', {
          method: 'POST',
          headers: { origin: 'http://localhost:3100' },
        }),
      ),
    ).not.toThrow();

    expect(() =>
      assertSameOriginForMutation(
        new Request('http://localhost:3100/api/auth/login', {
          method: 'POST',
        }),
      ),
    ).not.toThrow();

    expect(() =>
      assertSameOriginForMutation(
        new Request('http://localhost:3100/api/auth/login', {
          method: 'POST',
          headers: { origin: 'https://evil.example' },
        }),
      ),
    ).toThrow(/forbidden_origin/);

    expect(() =>
      assertSameOriginForMutation(
        new Request('http://localhost:3100/api/auth/login', {
          method: 'POST',
          headers: { 'sec-fetch-site': 'cross-site' },
        }),
      ),
    ).toThrow(/forbidden_origin/);
  });

  it('masks internal errors and sets private, no-store headers', async () => {
    const { HttpError, toResponse } = await import('@/server/http/errors');

    const internal = toResponse(
      new Error('SELECT password_hash FROM users failed'),
    );
    expect(internal.status).toBe(500);
    expect(internal.headers.get('cache-control')).toContain('no-store');
    expect(internal.headers.get('vary')).toBe('Cookie');
    await expect(internal.json()).resolves.toEqual({ error: 'internal_error' });

    const forbidden = toResponse(new HttpError(403, 'forbidden_origin'));
    expect(forbidden.status).toBe(403);
    await expect(forbidden.json()).resolves.toEqual({
      error: 'forbidden_origin',
    });
  });

  it('validates audit query params with positive cursor and strict action enum', () => {
    expect(auditQuerySchema.parse({ cursor: '', action: '' })).toEqual({
      cursor: undefined,
      action: undefined,
    });
    expect(
      auditQuerySchema.parse({
        cursor: '42',
        action: 'document.view',
        extra: 'ignored',
      }),
    ).toEqual({
      cursor: 42,
      action: 'document.view',
    });
    expect(auditQuerySchema.safeParse({ cursor: '0' }).success).toBe(false);
    expect(auditQuerySchema.safeParse({ cursor: 'abc' }).success).toBe(false);
    expect(auditQuerySchema.safeParse({ action: 'user.delete' }).success).toBe(
      false,
    );
  });
});
