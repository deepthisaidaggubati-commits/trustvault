import 'server-only';

export type RequestMeta = {
  ip: string | null;
  userAgent: string | null;
};

export function requestMetaFromHeaders(headers: Headers): RequestMeta {
  const forwarded = headers.get('x-forwarded-for');
  // First address in x-forwarded-for is the client IP on Vercel.
  const firstForwarded = forwarded?.split(',')[0]?.trim();
  const realIp = headers.get('x-real-ip')?.trim();
  const rawIp = firstForwarded || realIp || null;

  const rawUa = headers.get('user-agent');
  const userAgent = rawUa ? rawUa.slice(0, 256) : null;

  return {
    ip: rawIp ? rawIp.slice(0, 64) : null,
    userAgent,
  };
}

export function requestMeta(req: Request): RequestMeta {
  return requestMetaFromHeaders(req.headers);
}
