import 'server-only';

export type RequestMeta = {
  ip: string | null;
  userAgent: string | null;
};

export function requestMeta(req: Request): RequestMeta {
  const forwarded = req.headers.get('x-forwarded-for');
  // First address in x-forwarded-for is the client IP on Vercel.
  const firstForwarded = forwarded?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  const rawIp = firstForwarded || realIp || null;

  const rawUa = req.headers.get('user-agent');
  const userAgent = rawUa ? rawUa.slice(0, 256) : null;

  return {
    ip: rawIp ? rawIp.slice(0, 64) : null,
    userAgent,
  };
}
