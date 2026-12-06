import { expect, request, test } from '@playwright/test';
import { getBaseURL, newUser, randomEmail, randomPassword } from './helpers';

test.describe('Authentication & Session Security (P3.6)', () => {
  test('registration validates input, normalizes email, rejects duplicates, and hides passwordHash', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const ctx = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    const badEmail = await ctx.post('/api/auth/signup', {
      data: { email: 'not-an-email', password: randomPassword() },
    });
    expect(badEmail.status()).toBe(400);

    const shortPw = await ctx.post('/api/auth/signup', {
      data: { email: randomEmail(), password: 'too-short' },
    });
    expect(shortPw.status()).toBe(400);

    const rawEmail = `  MixedCase+${Date.now()}@Example.Test `;
    const password = randomPassword();
    const created = await ctx.post('/api/auth/signup', {
      data: { email: rawEmail, password },
    });
    expect(created.status()).toBe(201);
    const body = (await created.json()) as Record<string, unknown>;
    expect(body.email).toBe(rawEmail.trim().toLowerCase());
    expect(body.role).toBe('user');
    expect(body.passwordHash).toBeUndefined();
    expect(body.password).toBeUndefined();

    const dup = await ctx.post('/api/auth/signup', {
      data: { email: rawEmail.trim().toLowerCase(), password },
    });
    expect(dup.status()).toBe(409);

    await ctx.dispose();
  });

  test('T-AUTH-02: wrong password and unknown email return identical 401 body', async () => {
    const user = await newUser('auth02');
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const anon = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    const wrongPw = await anon.post('/api/auth/login', {
      data: { email: user.email, password: 'definitely-wrong-password-123' },
    });
    const unknownEmail = await anon.post('/api/auth/login', {
      data: {
        email: randomEmail('missing'),
        password: 'definitely-wrong-password-123',
      },
    });

    expect(wrongPw.status()).toBe(401);
    expect(unknownEmail.status()).toBe(401);
    expect(await wrongPw.json()).toEqual({ error: 'invalid_credentials' });
    expect(await unknownEmail.json()).toEqual(await wrongPw.json());

    await anon.dispose();
    await user.ctx.dispose();
  });

  test('T-AUTH-03: session cookie sets HttpOnly, SameSite=Lax, Path=/ (and __Host-/Secure on HTTPS)', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const isHttps = baseURL.startsWith('https://');
    const ctx = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    const res = await ctx.post('/api/auth/signup', {
      data: { email: randomEmail('cookie'), password: randomPassword() },
    });
    expect(res.status()).toBe(201);

    const setCookie = res.headers()['set-cookie'] ?? '';
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');
    expect(setCookie).toContain('Path=/');
    if (isHttps) {
      expect(setCookie).toContain('__Host-tv_session=');
      expect(setCookie).toContain('Secure');
    } else {
      expect(setCookie).toContain('tv_session=');
    }

    await ctx.dispose();
  });

  test('T-AUTH-04: after logout, cookie is cleared and replaying old cookie returns 401', async () => {
    const user = await newUser('auth04');
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;

    const before = await user.ctx.get('/api/auth/me');
    expect(before.status()).toBe(200);

    const logoutRes = await user.ctx.post('/api/auth/logout');
    expect(logoutRes.status()).toBe(204);
    const clearHeader = logoutRes.headers()['set-cookie'] ?? '';
    expect(clearHeader).toContain('Max-Age=0');

    // Replay the exact captured Cookie header in a fresh context after server-side deletion.
    const replay = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin, Cookie: user.cookieHeader },
    });
    const replayMe = await replay.get('/api/auth/me');
    expect(replayMe.status()).toBe(401);

    await replay.dispose();
    await user.ctx.dispose();
  });

  test('T-AUTH-05: forged, tampered, or missing session cookies return 401', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const cookieName = baseURL.startsWith('https://')
      ? '__Host-tv_session'
      : 'tv_session';

    const forged = await request.newContext({
      baseURL,
      extraHTTPHeaders: {
        Origin: origin,
        Cookie: `${cookieName}=forged_random_token_value_that_does_not_exist`,
      },
    });
    expect((await forged.get('/api/auth/me')).status()).toBe(401);
    await forged.dispose();

    const user = await newUser('auth05');
    const tamperedPair = `${user.cookieHeader.slice(0, -2)}AA`;
    const tampered = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin, Cookie: tamperedPair },
    });
    expect((await tampered.get('/api/auth/me')).status()).toBe(401);

    await tampered.dispose();
    await user.ctx.dispose();
  });

  test('T-AUTH-06: 6th failed login in 15 min returns 429 even with correct password', async () => {
    const user = await newUser('auth06');
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const attacker = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    for (let i = 0; i < 5; i++) {
      const failRes = await attacker.post('/api/auth/login', {
        data: { email: user.email, password: `wrong-attempt-${i}-1234` },
      });
      expect(failRes.status()).toBe(401);
    }

    const sixth = await attacker.post('/api/auth/login', {
      data: { email: user.email, password: user.password },
    });
    expect(sixth.status()).toBe(429);
    expect(await sixth.json()).toEqual({ error: 'rate_limited' });

    await attacker.dispose();
    await user.ctx.dispose();
  });

  test('T-AUTH-07: signup mass assignment (role=admin, forged id) is stripped', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const ctx = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    const forgedId = '00000000-0000-4000-8000-000000000001';
    const res = await ctx.post('/api/auth/signup', {
      data: {
        id: forgedId,
        role: 'admin',
        email: randomEmail('massassign'),
        password: randomPassword(),
      },
    });
    expect(res.status()).toBe(201);
    const body = (await res.json()) as { id: string; role: string };
    expect(body.role).toBe('user');
    expect(body.id).not.toBe(forgedId);

    const me = await ctx.get('/api/auth/me');
    expect(me.status()).toBe(200);
    expect(((await me.json()) as { role: string }).role).toBe('user');

    await ctx.dispose();
  });

  test('T-AUTH-08: cross-origin or cross-site Sec-Fetch-Site mutations return 403', async () => {
    const baseURL = getBaseURL();
    const badOrigin = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: 'https://evil.example' },
    });
    const res1 = await badOrigin.post('/api/auth/login', {
      data: { email: randomEmail(), password: randomPassword() },
    });
    expect(res1.status()).toBe(403);
    await badOrigin.dispose();

    const crossSite = await request.newContext({
      baseURL,
      extraHTTPHeaders: { 'Sec-Fetch-Site': 'cross-site' },
    });
    const res2 = await crossSite.post('/api/auth/signup', {
      data: { email: randomEmail(), password: randomPassword() },
    });
    expect(res2.status()).toBe(403);
    await crossSite.dispose();
  });

  test('T-AUTH-09 & T-AUTH-10: unauthenticated requests and x-middleware-subrequest bypass return 401', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const anon = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    expect((await anon.get('/api/auth/me')).status()).toBe(401);
    expect((await anon.post('/api/auth/logout')).status()).toBe(401);

    const bypass = await anon.get('/api/auth/me', {
      headers: {
        'x-middleware-subrequest': 'middleware:middleware:middleware',
      },
    });
    expect(bypass.status()).toBe(401);

    // Protected page redirects unauthenticated visitors to /login.
    const pageRes = await anon.get('/documents', { maxRedirects: 0 });
    expect([303, 307, 308]).toContain(pageRes.status());
    expect(pageRes.headers().location).toContain('/login');

    await anon.dispose();
  });

  test('login issues a fresh session token (session fixation protection)', async () => {
    const user = await newUser('fixation');
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const loginCtx = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });

    const res = await loginCtx.post('/api/auth/login', {
      data: { email: user.email, password: user.password },
    });
    expect(res.status()).toBe(200);
    const secondCookie =
      (res.headers()['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(secondCookie).not.toBe('');
    expect(secondCookie).not.toBe(user.cookieHeader);

    await loginCtx.dispose();
    await user.ctx.dispose();
  });
});
