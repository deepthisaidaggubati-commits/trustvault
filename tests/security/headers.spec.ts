import { expect, request, test } from '@playwright/test';
import { getBaseURL, newUser } from './helpers';

function assertBaselineSecurityHeaders(headers: Record<string, string>) {
  expect(headers['x-frame-options']).toBe('SAMEORIGIN');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');

  const csp = headers['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/=]+'/);
  expect(csp).toContain("'strict-dynamic'");
  // script-src must never fall back to unsafe-inline when nonces are active.
  const scriptSrcMatch = csp.match(/script-src ([^;]+)/);
  expect(scriptSrcMatch?.[1] ?? '').not.toContain("'unsafe-inline'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'none'");
  expect(csp).toContain("form-action 'self'");
  expect(csp).toContain("frame-ancestors 'self'");
  expect(csp).toContain("frame-src 'self'");
  return csp;
}

test.describe('P8.1 / T-HDR-01 Nonce CSP & Page Security Headers', () => {
  test('T-HDR-01: public and authenticated pages return strict per-request nonce CSP and security headers', async () => {
    const baseURL = getBaseURL();
    const anon = await request.newContext({ baseURL });

    const seenNonces = new Set<string>();
    for (const path of ['/', '/login', '/signup', '/']) {
      const res = await anon.get(path);
      expect(res.status()).toBe(200);
      const csp = assertBaselineSecurityHeaders(res.headers());
      const nonceMatch = csp.match(/'nonce-([^']+)'/);
      expect(nonceMatch?.[1]).toBeTruthy();
      seenNonces.add(nonceMatch![1]!);
    }
    // Two separate requests to / must never reuse the same nonce.
    expect(seenNonces.size).toBe(4);
    await anon.dispose();

    const user = await newUser('hdr-u');
    for (const path of ['/documents', '/shared', '/audit']) {
      const res = await user.ctx.get(path);
      expect(res.status()).toBe(200);
      assertBaselineSecurityHeaders(res.headers());
    }
    await user.ctx.dispose();
  });
});
