import { randomBytes } from 'node:crypto';
import { request, type APIRequestContext } from '@playwright/test';

export function getBaseURL(): string {
  return process.env.BASE_URL ?? 'http://localhost:3100';
}

export function randomEmail(prefix = 'pw'): string {
  return `${prefix}+${randomBytes(6).toString('hex')}@example.test`;
}

export function randomPassword(): string {
  return `Tv!${randomBytes(12).toString('base64url')}9`;
}

export type TestUserSession = {
  email: string;
  password: string;
  userId: string;
  role: string;
  ctx: APIRequestContext;
  cookieHeader: string;
};

export async function newUser(prefix = 'pw'): Promise<TestUserSession> {
  const baseURL = getBaseURL();
  const origin = new URL(baseURL).origin;
  const email = randomEmail(prefix);
  const password = randomPassword();

  const ctx = await request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: origin },
  });

  const res = await ctx.post('/api/auth/signup', {
    data: { email, password },
  });
  if (res.status() !== 201) {
    throw new Error(
      `newUser signup failed with ${res.status()}: ${await res.text()}`,
    );
  }
  const user = (await res.json()) as {
    id: string;
    email: string;
    role: string;
  };
  const setCookie = res.headers()['set-cookie'] ?? '';
  const cookiePair = setCookie.split(';')[0] ?? '';

  return {
    email: user.email,
    password,
    userId: user.id,
    role: user.role,
    ctx,
    cookieHeader: cookiePair,
  };
}

export async function uploadDoc(
  ctx: APIRequestContext,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<string> {
  const res = await ctx.post('/api/documents', {
    multipart: { file },
  });
  if (res.status() !== 201) {
    throw new Error(
      `uploadDoc failed with ${res.status()}: ${await res.text()}`,
    );
  }
  const body = (await res.json()) as { id: string };
  return body.id;
}

export async function shareDoc(
  ctx: APIRequestContext,
  docId: string,
  email: string,
  permission: 'view' | 'download',
): Promise<number> {
  const res = await ctx.post(`/api/documents/${docId}/shares`, {
    data: { email, permission },
  });
  return res.status();
}

export async function revokeDoc(
  ctx: APIRequestContext,
  docId: string,
  granteeId: string,
): Promise<number> {
  const res = await ctx.delete(`/api/documents/${docId}/shares/${granteeId}`);
  return res.status();
}
