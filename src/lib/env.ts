import { z } from 'zod';

const schema = z.object({
  // Least-privilege runtime role URL (trustvault_app); never the owner role in prod.
  DATABASE_URL: z.string().url(),
  // 256-bit symmetric key for AES-256-GCM file encryption at rest (kept outside the DB).
  FILE_ENCRYPTION_KEY: z
    .string()
    .refine(
      (v) => Buffer.from(v, 'base64').length === 32,
      'FILE_ENCRYPTION_KEY must be base64 of 32 bytes',
    ),
  // Allowed origins for CSRF origin verification on state-changing requests.
  APP_ORIGINS: z
    .string()
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .refine(
      (arr) => arr.length > 0,
      'APP_ORIGINS must include at least one origin',
    ),
  // Owner URL for local/CI migrations and admin scripts only; never set on Vercel.
  DATABASE_URL_OWNER: z.string().url().optional(),
});

export type EnvConfig = z.infer<typeof schema>;

function parseEnv(): EnvConfig {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}

// Next.js imports dynamic route modules during `next build` ("Collecting page data")
// even when runtime secrets are absent in Preview/build-only environments.
// Defer parsing only during `phase-production-build` when runtime vars are missing;
// tests, local servers, and live requests still fail closed on invalid/missing env.
const isBuildPhaseMissingEnv =
  process.env.NEXT_PHASE === 'phase-production-build' &&
  (!process.env.DATABASE_URL ||
    !process.env.FILE_ENCRYPTION_KEY ||
    !process.env.APP_ORIGINS);

let cachedEnv: EnvConfig | null = isBuildPhaseMissingEnv ? null : parseEnv();

function resolveEnv(): EnvConfig {
  if (!cachedEnv) {
    cachedEnv = parseEnv();
  }
  return cachedEnv;
}

export const env: EnvConfig = isBuildPhaseMissingEnv
  ? (new Proxy({} as EnvConfig, {
      get(_target, prop) {
        return Reflect.get(resolveEnv(), prop);
      },
    }) as EnvConfig)
  : cachedEnv!;

export function getIsHttps(): boolean {
  const primary = resolveEnv().APP_ORIGINS[0];
  return primary?.startsWith('https://') ?? false;
}

const buildPrimaryOrigin = (process.env.APP_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .find(Boolean);

// Enforce __Host- cookie prefix and Secure flag whenever the primary origin is HTTPS.
export const isHttps = isBuildPhaseMissingEnv
  ? (buildPrimaryOrigin?.startsWith('https://') ?? false)
  : (cachedEnv!.APP_ORIGINS[0]?.startsWith('https://') ?? false);
