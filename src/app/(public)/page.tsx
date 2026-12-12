import Link from 'next/link';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Database,
  FileLock2,
  Fingerprint,
  ListChecks,
  RotateCcw,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ds/logo';
import { MagneticButton, Reveal } from '@/components/ds/motion';
import { HeroVaultScene } from '@/components/three/hero-vault-scene';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

// Every claim below maps to a control in the codebase (see THREATS.md); no invented numbers.
const SPEC_INDEX = [
  {
    num: '01',
    tag: 'ENCRYPTION AT REST',
    icon: FileLock2,
    title: 'Private by default',
    body: 'New uploads are verified by magic bytes, visible only to the owner, and sealed with AES-256-GCM (AAD bound to document ID).',
  },
  {
    num: '02',
    tag: 'EXPLICIT RECIPIENTS',
    icon: ListChecks,
    title: 'Share with named accounts',
    body: 'Grant view-only preview or full download access to a specific registered email address. Public links do not exist.',
  },
  {
    num: '03',
    tag: 'PER-REQUEST AUTHZ',
    icon: RotateCcw,
    title: 'Revocation takes effect immediately',
    body: 'Every view, download, and metadata request queries Postgres directly—no presigned URLs or JWT claims survive revocation.',
  },
  {
    num: '04',
    tag: 'HASH-CHAINED LOG',
    icon: Fingerprint,
    title: 'Tamper-evident audit trail',
    body: 'Uploads, shares, views, downloads, and denied attempts write in the same transaction; triggers block updates or deletes.',
  },
];

const PIPELINE_STEPS = [
  {
    step: 'Session cookie',
    detail: '256-bit opaque token hashed with SHA-256 against active DB sessions',
    tone: 'text-ink',
  },
  {
    step: 'resolveAccess()',
    detail: 'Single Postgres query verifies ownership, active share, and non-deletion',
    tone: 'text-brand',
  },
  {
    step: 'can(actor, action)',
    detail: 'Pure policy returns 200 authorized, 403 view-only block, or 404 hidden',
    tone: 'text-success',
  },
  {
    step: 'recordAudit()',
    detail: 'Locked SHA-256 chain row committed atomically in the same transaction',
    tone: 'text-ink',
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
    title: 'Upload & seal',
    body: 'Magic bytes confirm the real format before AES-256-GCM encryption at rest.',
  },
  {
    n: '02',
    title: 'Grant named access',
    body: 'Pick an account email and decide between inline view or download.',
  },
  {
    n: '03',
    title: 'Verify the chain',
    body: 'Every access event and denial lands inside the immutable SHA-256 chain.',
  },
];

export default async function LandingPage() {
  // Reading the session makes this page dynamic, so per-request CSP nonces apply.
  const user = await getCurrentUser();

  return (
    <div className="bg-canvas flex min-h-dvh flex-col">
      <SiteHeader user={user} />
      <main id="main" className="flex-1">
        {/* Section 1: Open-air Warm Editorial Hero + sculptural 3D Vault Plates */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12">
          <div className="animate-enter space-y-7">
            <div className="flex items-center gap-3">
              <span className="bg-brand h-px w-8" aria-hidden="true" />
              <span className="text-ink-muted font-mono text-[11px] uppercase tracking-[0.16em]">
                Server-enforced document vault
              </span>
            </div>

            <h1 className="font-display text-ink text-4xl leading-[1.04] font-medium tracking-[-0.02em] sm:text-5xl lg:text-[3.75rem]">
              Share sensitive files.
              <br />
              <span className="text-brand italic">Keep complete control.</span>
            </h1>

            <p className="text-ink-muted max-w-lg text-base leading-relaxed sm:text-[1.0625rem]">
              Documents stay private until you share them with a named
              colleague. PostgreSQL checks every request before serving a byte,
              and every attempt is recorded in an append-only audit chain.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {user ? (
                <MagneticButton>
                  <Button asChild size="lg" variant="accent">
                    <Link href="/documents" prefetch={false}>
                      Open My Documents
                      <ArrowRight
                        className="transition-transform duration-(--duration-fast) group-hover/button:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </Button>
                </MagneticButton>
              ) : (
                <>
                  <MagneticButton>
                    <Button asChild size="lg" variant="accent">
                      <Link href="/signup">
                        Create account
                        <ArrowRight
                          className="transition-transform duration-(--duration-fast) group-hover/button:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </Button>
                  </MagneticButton>
                  <Button asChild variant="outline" size="lg">
                    <Link href="/login">Log in</Link>
                  </Button>
                </>
              )}
            </div>

            <p className="border-line text-ink-muted border-t pt-5 font-mono text-xs">
              AES-256-GCM at rest · Argon2id passwords · SHA-256 audit log
            </p>
          </div>

          <div className="animate-enter relative [animation-delay:80ms]">
            <HeroVaultScene />
          </div>
        </section>

        {/* Section 2: Editorial Asymmetric Split + Server Request Decision Ledger */}
        <section
          aria-labelledby="features-heading"
          className="border-line bg-surface border-y"
        >
          <Reveal className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-5">
              <span className="text-brand font-mono text-xs uppercase tracking-[0.14em]">
                Request architecture
              </span>
              <h2
                id="features-heading"
                className="font-display text-ink text-3xl leading-tight font-medium tracking-[-0.02em] sm:text-4xl"
              >
                Access control that lives on the server, not in the interface.
              </h2>
              <p className="text-ink-muted text-sm leading-relaxed sm:text-base">
                Hiding buttons in React is convenience, not security. Every
                route handler calls the same domain service, checks live state in
                Postgres, and commits an audit entry before decrypted bytes
                leave the server.
              </p>
            </div>

            <div className="surface-card border-line bg-canvas rounded-xl border p-6 sm:p-8 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
                <div className="flex items-center gap-2">
                  <Database className="text-brand size-4" aria-hidden="true" />
                  <span className="text-ink text-sm font-semibold">
                    Authorization path
                  </span>
                </div>
                <code className="border-line bg-surface text-ink-muted rounded-sm border px-2 py-0.5 font-mono text-[11px]">
                  GET /api/documents/[id]/download
                </code>
              </div>
              <ol className="divide-line border-line divide-y border-t">
                {PIPELINE_STEPS.map((item, idx) => (
                  <li
                    key={item.step}
                    className="hover:bg-surface/75 flex items-start gap-3.5 py-4 transition-colors duration-(--duration-fast)"
                  >
                    <span className="border-line-strong bg-surface text-ink-muted mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-mono text-xs font-semibold ${item.tone}`}
                      >
                        {item.step}
                      </p>
                      <p className="text-ink-muted mt-0.5 text-sm">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="border-line mt-4 flex flex-wrap gap-2 border-t pt-4 font-mono text-[11px]">
                <span className="border-success/25 bg-success/10 text-success inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  200 Authorized
                </span>
                <span className="border-warning/25 bg-warning/10 text-warning rounded-full border px-2.5 py-0.5">
                  403 View-only download
                </span>
                <span className="border-danger/25 bg-danger/10 text-danger rounded-full border px-2.5 py-0.5">
                  404 Stranger or revoked
                </span>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Section 3: Ruled Feature Specification Ledger (distinct editorial rows, not 4 boxes) */}
        <section aria-labelledby="specs-heading" className="bg-canvas">
          <Reveal className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="text-brand font-mono text-xs uppercase tracking-[0.14em]">
                  Core guarantees
                </span>
                <h2
                  id="specs-heading"
                  className="font-display text-ink mt-2 text-3xl font-medium tracking-[-0.02em]"
                >
                  Built for confidential accountability
                </h2>
              </div>
              <p className="text-ink-muted max-w-sm text-sm">
                Four structural safeguards verified automatically across unit,
                database, and API security suites.
              </p>
            </div>

            <div className="divide-line border-line divide-y border-y">
              {SPEC_INDEX.map(({ num, tag, icon: Icon, title, body }) => (
                <div
                  key={num}
                  className="group grid gap-4 py-6 transition-colors duration-(--duration-fast) hover:bg-surface/65 sm:px-4 md:grid-cols-[5rem_12rem_minmax(0,1fr)] md:items-baseline"
                >
                  <span className="text-ink-muted font-mono text-xs">
                    {num}
                  </span>
                  <div className="flex items-center gap-2">
                    <Icon
                      className="text-brand size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-ink-muted font-mono text-[11px] tracking-wider">
                      {tag}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-ink text-base font-semibold">
                      {title}
                    </h3>
                    <p className="text-ink-muted text-sm leading-relaxed">
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* Section 4: Workflow timeline + Warm Sand architectural boundary band */}
        <section
          aria-labelledby="how-heading"
          className="border-line bg-surface border-t"
        >
          <Reveal className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2
              id="how-heading"
              className="font-display text-ink text-3xl font-medium tracking-[-0.02em]"
            >
              How it works
            </h2>
            <ol className="stagger-list mt-10 grid gap-8 sm:grid-cols-3">
              {STEPS.map((step) => (
                <li
                  key={step.n}
                  className="group border-line relative space-y-2 border-t pt-5 transition-colors duration-(--duration-base)"
                >
                  <span
                    className="bg-brand absolute -top-px left-0 h-0.5 w-full origin-left scale-x-0 transition-transform duration-(--duration-slow) ease-(--ease-out) group-hover:scale-x-100"
                    aria-hidden="true"
                  />
                  <span className="text-brand font-mono text-sm font-semibold">
                    {step.n}
                  </span>
                  <h3 className="text-ink text-lg font-semibold">
                    {step.title}
                  </h3>
                  <p className="text-ink-muted text-sm leading-relaxed">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>

            <div className="bg-sand border-line mt-16 grid gap-8 rounded-2xl border p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
              <div className="space-y-3">
                <span className="text-brand font-mono text-xs uppercase tracking-[0.14em]">
                  Explicit boundaries
                </span>
                <h3 className="font-display text-ink text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
                  What TrustVault never does
                </h3>
                <p className="text-ink-muted max-w-md text-sm leading-relaxed">
                  Every file request goes through the application and its
                  permission check. Nothing bypasses it.
                </p>
              </div>
              <ul className="stagger-list grid gap-3 sm:grid-cols-2">
                {NOT_DONE.map((item) => (
                  <li
                    key={item}
                    className="border-line-strong/60 bg-surface text-ink flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm transition-transform duration-(--duration-fast) hover:-translate-y-0.5"
                  >
                    <Ban
                      className="text-danger size-4 shrink-0"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-line bg-canvas border-t">
        <div className="text-ink-muted mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo />
          <p>Built for confidential document sharing.</p>
        </div>
      </footer>
    </div>
  );
}
