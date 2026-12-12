'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, CircleAlert, Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type AuthMode = 'login' | 'signup';

const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Invalid email or password.',
  email_exists: 'An account with this email already exists.',
  rate_limited:
    'Too many failed login attempts. Please wait 15 minutes and try again.',
  invalid_input: 'Please check your email and password and try again.',
  forbidden_origin: 'Request origin is not allowed.',
};

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const isSignup = mode === 'signup';

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (isSignup && (password.length < 12 || password.length > 128)) {
      setError('Password must be between 12 and 128 characters.');
      return;
    }
    if (!isSignup && !password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        isSignup ? '/api/auth/signup' : '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmedEmail, password }),
        },
      );

      if (!res.ok) {
        let code = '';
        try {
          const data = (await res.json()) as { error?: string };
          code = data.error ?? '';
        } catch {
          code = '';
        }
        const message =
          ERROR_MESSAGES[code] ??
          'Unable to complete authentication. Please try again.';
        setError(message);
        toast.error(message);
        return;
      }

      toast.success(isSignup ? 'Account created.' : 'Signed in.');
      router.push('/documents');
      router.refresh();
    } catch {
      const message =
        'Network error. Please check your connection and try again.';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  const length = password.length;
  const lengthOk = length >= 12 && length <= 128;

  return (
    <div className="surface-card animate-enter border-line bg-surface/85 w-full max-w-sm rounded-xl border p-6 backdrop-blur-sm sm:p-8">
      <div className="mb-7 space-y-2">
        <h1 className="text-ink text-[1.75rem] font-semibold tracking-[-0.02em]">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-ink-muted text-sm leading-relaxed">
          {isSignup
            ? 'Your documents stay private until you share them with a named person.'
            : 'Log in to your private document vault.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="animate-shake border-danger/30 bg-danger/10 text-danger flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm"
          >
            <CircleAlert
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="auth-email">Email</Label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={254}
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            aria-invalid={Boolean(error)}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="auth-password">Password</Label>
            {isSignup && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-mono text-xs transition-colors',
                  lengthOk ? 'text-success' : 'text-ink-muted',
                )}
                aria-hidden="true"
              >
                {lengthOk && <Check className="animate-pop size-3" />}
                {length}/12
              </span>
            )}
          </div>
          <div className="relative">
            <Input
              id="auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
              minLength={isSignup ? 12 : 1}
              maxLength={128}
              placeholder={
                isSignup ? 'At least 12 characters' : 'Enter your password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
              onBlur={() => setCapsLock(false)}
              disabled={submitting}
              className="pr-12"
              aria-invalid={Boolean(error)}
              aria-describedby={isSignup ? 'password-guidance' : undefined}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-ink-muted hover:text-ink absolute top-1/2 right-1 -translate-y-1/2"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              disabled={submitting}
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
          {isSignup && (
            <div className="space-y-1.5">
              {/* Shows the one rule the server enforces (length); it is not a strength score. */}
              <div
                className="bg-line h-1 overflow-hidden rounded-full"
                aria-hidden="true"
              >
                <div
                  className={cn(
                    'h-full rounded-full transition-[width,background-color] duration-(--duration-base)',
                    lengthOk ? 'bg-success' : 'bg-ink-muted',
                  )}
                  style={{ width: `${Math.min(length / 12, 1) * 100}%` }}
                />
              </div>
              <p id="password-guidance" className="text-ink-muted text-xs">
                Use 12 to 128 characters. A passphrase of several words works
                well.
              </p>
            </div>
          )}
          {capsLock && (
            <p className="animate-enter text-warning text-xs" role="status">
              Caps Lock is on.
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
        >
          {submitting && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          {isSignup ? 'Create account' : 'Log in'}
        </Button>

        <p className="text-ink-muted text-center text-sm">
          {isSignup ? (
            <>
              Already have an account?{' '}
              <Link
                href="/login"
                className="text-ink font-medium underline underline-offset-4"
              >
                Log in
              </Link>
            </>
          ) : (
            <>
              Need an account?{' '}
              <Link
                href="/signup"
                className="text-ink font-medium underline underline-offset-4"
              >
                Sign up
              </Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
