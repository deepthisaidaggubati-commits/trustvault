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

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `${i.path.join('.') || 'env'}: ${i.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${issues}`);
}

export const env = parsed.data;
// Enforce __Host- cookie prefix and Secure flag whenever the primary origin is HTTPS.
export const isHttps = env.APP_ORIGINS[0]?.startsWith('https://') ?? false;
