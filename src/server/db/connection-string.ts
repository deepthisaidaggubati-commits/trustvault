import 'server-only';

/**
 * pg v8 already treats `sslmode=require|prefer|verify-ca` as `verify-full` (full certificate and
 * hostname verification) but prints a SECURITY WARNING on every new connection. Spelling out
 * `verify-full` keeps exactly the same, strict behaviour and stops the warning flooding the
 * Vercel logs. It never weakens TLS: `disable`/`allow` are left untouched, and nothing is
 * downgraded.
 */
export function withExplicitVerifyFull(url: string): string {
  return url.replace(
    /([?&]sslmode=)(require|prefer|verify-ca)(?=&|$)/i,
    '$1verify-full',
  );
}
