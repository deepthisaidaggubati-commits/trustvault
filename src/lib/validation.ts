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
