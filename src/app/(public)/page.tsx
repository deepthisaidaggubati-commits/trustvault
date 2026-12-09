import Link from 'next/link';
import {
  ArrowRight,
  Ban,
  EyeOff,
  FileLock2,
  Fingerprint,
  ListChecks,
  RotateCcw,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import { VaultArt } from '@/components/ds/vault-art';
import { Logo } from '@/components/ds/logo';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

// Every claim below maps to a control in the codebase (see THREATS.md); no invented numbers.
const FEATURES = [
  {
    icon: FileLock2,
    title: 'Private by default',
    body: 'A new document is visible only to its owner. Contents are encrypted at rest with AES-256-GCM.',
  },
  {
    icon: ListChecks,
    title: 'Share with named people',
    body: 'Grant view or view-and-download access to a specific account. There are no public links.',
  },
  {
    icon: RotateCcw,
    title: 'Revocation is immediate',
    body: 'Access is checked in the database on every request, so a revoked share stops working on the next one.',
  },
  {
    icon: Fingerprint,
    title: 'Tamper-evident audit',
    body: 'Uploads, shares, views, downloads and denials are hash-chained in an append-only log.',
  },
];

const NOT_DONE = [
  'No presigned or public URLs',
  'No share tokens or magic links',
  'No permissions stored in cookies',
  'No cached private responses',
];

const STEPS = [
  {
    n: '01',
    title: 'Upload',
    body: 'The server checks the real file type and encrypts it.',
  },
  {
    n: '02',
    title: 'Share',
    body: 'Pick a person by email and a permission level.',
  },
  {
    n: '03',
    title: 'Audit',
    body: 'Views, downloads and denied attempts are recorded.',
  },
];

export default async function LandingPage() {
  // Reading the session makes this page dynamic, so per-request CSP nonces apply.
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader user={user} />
      <main id="main" className="flex-1">
        {/* Hero */}
        <div className="relative isolate overflow-hidden">
          <div className="bg-aurora -z-10" aria-hidden="true" />
          <div
            className="bg-dot-grid absolute inset-0 -z-10"
            aria-hidden="true"
          />
          <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-16 pb-20 sm:px-6 sm:pt-24 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="animate-enter space-y-6">
              <p className="gradient-border text-ink-muted inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium">
                <span
                  className="bg-rose text-rose pulse-dot size-1.5 rounded-full"
                  aria-hidden="true"
                />
                Confidential document sharing
              </p>
              <h1 className="text-ink text-4xl leading-[1.05] font-semibold tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]">
                Share sensitive files.
                <br />
                <span className="text-gradient">Keep the control.</span>
              </h1>
              <p className="text-ink-muted max-w-xl text-base leading-relaxed sm:text-lg">
                Documents stay private until you share them with a named
                colleague. The server checks access on every request, and every
                attempt is written to an append-only, hash-chained audit log.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {user ? (
                  <Button asChild size="lg" variant="accent">
                    <Link href="/documents" prefetch={false}>
                      Open My Documents
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild size="lg" variant="accent">
                      <Link href="/signup">
                        Create account
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="lg">
                      <Link href="/login">Log in</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
            <div className="beam-border bg-surface/80 animate-enter rounded-lg p-6 shadow-[0_30px_80px_-40px_var(--brand)] backdrop-blur [animation-delay:80ms] sm:p-10">
              <VaultArt className="animate-float w-full" />
            </div>
          </section>
        </div>

        {/* Features */}
        <section
          aria-labelledby="features-heading"
          className="border-line bg-surface border-y"
        >
          <div className="reveal mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <h2
              id="features-heading"
              className="text-ink max-w-xl text-2xl font-semibold tracking-[-0.02em] sm:text-3xl"
            >
              Access control that lives on the server, not in the interface.
            </h2>
            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="hover-glow border-line bg-canvas space-y-3 rounded-lg border p-6 sm:p-8"
                >
                  <span className="bg-brand/10 text-brand ring-brand/25 inline-flex size-10 items-center justify-center rounded-md ring-1">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-ink text-base font-semibold">{title}</h3>
                  <p className="text-ink-muted text-sm leading-relaxed">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          aria-labelledby="how-heading"
          className="reveal mx-auto w-full max-w-6xl px-4 py-20 sm:px-6"
        >
          <h2
            id="how-heading"
            className="text-ink text-2xl font-semibold tracking-[-0.02em] sm:text-3xl"
          >
            How it works
          </h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step) => (
              <li
                key={step.n}
                className="group border-line hover:border-brand space-y-2 border-t pt-5 transition-colors duration-(--duration-base)"
              >
                <span className="text-gradient font-mono text-sm font-semibold">
                  {step.n}
                </span>
                <h3 className="text-ink text-lg font-semibold">{step.title}</h3>
                <p className="text-ink-muted text-sm leading-relaxed">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* What it never does */}
        <section className="reveal mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
          <div className="gradient-border text-ink relative grid gap-8 overflow-hidden rounded-lg p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
            <div
              className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-[var(--rose)] opacity-15 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative space-y-3">
              <EyeOff className="text-rose size-6" aria-hidden="true" />
              <h2 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
                What TrustVault never does
              </h2>
              <p className="text-ink-muted max-w-md text-sm leading-relaxed">
                Every file request goes through the application and its
                permission check. Nothing bypasses it.
              </p>
            </div>
            <ul className="relative grid gap-3 sm:grid-cols-2">
              {NOT_DONE.map((item) => (
                <li
                  key={item}
                  className="border-line bg-canvas/60 hover:border-rose/50 flex items-center gap-2.5 rounded-md border px-4 py-3 text-sm transition-colors duration-(--duration-base)"
                >
                  <Ban
                    className="text-rose size-4 shrink-0"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-line border-t">
        <div className="text-ink-muted mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo />
          <p>Built for confidential document sharing.</p>
        </div>
      </footer>
    </div>
  );
}
