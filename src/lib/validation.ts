import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

// Enforce 12-128 character password policy on signup (avoid bcrypt-style 72-byte truncation).
export const passwordSchema = z.string().min(12).max(128);

// Unknown keys are stripped by default in zod objects (never .passthrough()) to stop mass assignment.
export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

// Login allows any non-empty password up to 128 chars so invalid attempts reach timing-equalized verification.
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const uuidSchema = z.string().uuid();

export function isUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}

export const sharePermissionSchema = z.enum(['view', 'download']);

export const shareInputSchema = z.object({
  email: emailSchema,
  permission: sharePermissionSchema,
});

export const AUDIT_ACTIONS = [
  'user.signup',
  'user.login',
  'user.login_failed',
  'user.logout',
  'document.upload',
  'document.view',
  'document.download',
  'document.delete',
  'share.grant',
  'share.update',
  'share.revoke',
  'access.denied',
  'user.role_change',
] as const;

export const auditActionSchema = z.enum(AUDIT_ACTIONS);

const emptyToUndefined = (value: unknown) =>
  value === '' || value === null || value === undefined ? undefined : value;

// Keyset cursor (seq > 0) and optional action filter; unknown query keys are stripped.
export const auditQuerySchema = z.object({
  cursor: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  ),
  action: z.preprocess(emptyToUndefined, auditActionSchema.optional()),
});
