'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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

  return (
    <Card className="border-border mx-auto w-full max-w-md shadow-none">
      <CardHeader className="space-y-1.5">
        <div className="text-primary flex items-center gap-2">
          <ShieldCheck className="size-4" aria-hidden="true" />
          <span className="font-mono text-xs font-medium tracking-wider uppercase">
            {isSignup ? 'Create Vault Account' : 'Sign In'}
          </span>
        </div>
        <CardTitle className="text-2xl font-semibold tracking-tight">
          {isSignup ? 'Create your account' : 'Log in to TrustVault'}
        </CardTitle>
        <CardDescription>
          {isSignup
            ? 'Sessions are stored server-side with Argon2id password protection.'
            : 'Enter your credentials to access your private document vault.'}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
            >
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="auth-email">Email</Label>
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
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
            <Label htmlFor="auth-password">Password</Label>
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
                disabled={submitting}
                className="pr-10"
                aria-invalid={Boolean(error)}
                aria-describedby={isSignup ? 'password-guidance' : undefined}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 -translate-y-1/2"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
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
              <p
                id="password-guidance"
                className="text-muted-foreground text-xs"
              >
                Use 12 to 128 characters. Passphrases are encouraged.
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && (
              <Loader2
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            {isSignup ? 'Create account' : 'Log in'}
          </Button>

          <p className="text-muted-foreground text-center text-sm">
            {isSignup ? (
              <>
                Already have an account?{' '}
                <Link
                  href="/login"
                  className="text-foreground font-medium underline underline-offset-4"
                >
                  Log in
                </Link>
              </>
            ) : (
              <>
                Need an account?{' '}
                <Link
                  href="/signup"
                  className="text-foreground font-medium underline underline-offset-4"
                >
                  Sign up
                </Link>
              </>
            )}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
