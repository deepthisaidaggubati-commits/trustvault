import Link from 'next/link';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Database,
  EyeOff,
  FileLock2,
  Fingerprint,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ds/logo';
import { MagneticButton, Reveal } from '@/components/ds/motion';
import { HeroVaultScene } from '@/components/three/hero-vault-scene';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

const CRYPTO_SPECS = [
  { label: 'Encryption', value: 'AES-256-GCM' },
  { label: 'Passwords', value: 'Argon2id' },
  { label: 'Audit log', value: 'SHA-256 chain' },
  { label: 'Unauthorized', value: 'Uniform 404' },
];

// Every claim below maps to a control in the codebase (see THREATS.md); no invented numbers.
const CONTROL_ROWS = [
  {
    icon: FileLock2,
    tag: 'STORAGE',
    title: 'Private by default',
    body: 'New uploads are encrypted at rest with AES-256-GCM (AAD bound to document ID) and visible only to the owner.',
  },
  {
    icon: RotateCcw,
    tag: 'REVOCATION',
    title: 'Immediate cutoff on revoke',
    body: 'Every view, download, and metadata call queries Postgres directly—no presigned URLs or JWT claims survive revocation.',
  },
  {
    icon: Fingerprint,
    tag: 'AUDITABILITY',
    title: 'Append-only, hash-chained trail',
    body: 'Uploads, shares, previews, downloads, and denials write inside the transaction and block UPDATE/DELETE via triggers.',
  },
];

const PIPELINE_STEPS = [
  {
    step: 'Cookie',
    detail: '256-bit opaque token → SHA-256 lookup in sessions',
    tone: 'text-ink',
  },
  {
    step: 'resolveAccess()',
    detail: 'One Postgres query checks owner, active share, not deleted',
    tone: 'text-brand',
  },
  {
    step: 'can(actor, action)',
    detail: 'Pure policy returns allow (200), deny (403), or hide (404)',
    tone: 'text-success',
  },
  {
    step: 'recordAudit()',
    detail: 'Locked chain row hashed in the same transaction',
    tone: 'text-rose',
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
    body: 'Magic bytes verify the real file format before AES-256-GCM encryption.',
  },
  {
    n: '02',
    title: 'Grant named access',
    body: 'Share by account email at view-only or view-and-download capability.',
  },
  {
    n: '03',
    title: 'Verify the chain',
    body: 'Every grant, view, download, and blocked probe lands in the hash chain.',
  },
];

export default async function LandingPage() {
  // Reading the session makes this page dynamic, so per-request CSP nonces apply.
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader user={user} />
      <main id="main" className="flex-1">
        {/* Hero: editorial copy + live cryptographic telemetry + interactive 3D vault lattice */}
        <div className="relative isolate overflow-hidden">
          <div className="bg-aurora -z-10" aria-hidden="true" />
          <div
            className="bg-dot-grid absolute inset-0 -z-10"
            aria-hidden="true"
          />
          <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
            <div className="animate-enter space-y-6">
              <p className="gradient-border text-ink-muted inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium">
                <span
                  className="bg-rose text-rose pulse-dot size-1.5 rounded-full"
                  aria-hidden="true"
                />
                Confidential document sharing
              </p>
              <h1 className="text-ink text-4xl leading-[1.03] font-semibold tracking-[-0.035em] sm:text-5xl lg:text-[3.6rem]">
                Share sensitive files.
                <br />
                <span className="text-gradient">Keep the control.</span>
              </h1>
              <p className="text-ink-muted max-w-xl text-base leading-relaxed sm:text-[1.0625rem]">
                Documents stay private until you share them with a named
                colleague. Postgres authorizes every single byte on the server,
                and every attempt writes into a tamper-evident SHA-256 log.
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

              <dl className="border-line grid grid-cols-2 gap-4 border-t pt-6 sm:grid-cols-4">
                {CRYPTO_SPECS.map((spec) => (
                  <div key={spec.label} className="space-y-0.5">
                    <dt className="text-ink-muted text-[11px] uppercase tracking-wider">
                      {spec.label}
                    </dt>
                    <dd className="text-ink font-mono text-xs font-medium">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="beam-border bg-surface/85 animate-enter relative overflow-hidden rounded-xl border border-line/70 shadow-[0_32px_90px_-42px_var(--brand)] backdrop-blur [animation-delay:80ms]">
              <div className="border-line bg-surface-2/65 flex items-center justify-between border-b px-4 py-2.5 font-mono text-[11px]">
                <span className="text-ink-muted inline-flex items-center gap-1.5">
                  <ShieldCheck
                    className="text-brand size-3.5"
                    aria-hidden="true"
                  />
                  VAULT CORE · 3D LATTICE
                </span>
                <span className="text-success inline-flex items-center gap-1.5">
                  <span
                    className="bg-success pulse-dot size-1.5 rounded-full"
                    aria-hidden="true"
                  />
                  ENFORCED
                </span>
              </div>
              <div className="p-4 sm:p-6">
                <HeroVaultScene />
              </div>
              <div className="border-line bg-surface-2/40 text-ink-muted flex items-center justify-between border-t px-4 py-2 font-mono text-[10px] tracking-wide">
                <span>AAD = DOC_ID</span>
                <span>POINTER-INTERACTIVE WEBGL</span>
              </div>
            </div>
          </section>
        </div>

        {/* Section 2: Asymmetric 12-column architectural blueprint + hairline control list */}
        <section
          aria-labelledby="features-heading"
          className="border-line bg-surface border-y"
        >
          <Reveal className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl space-y-2">
              <p className="text-brand font-mono text-xs uppercase tracking-wider">
                Server-first architecture
              </p>
              <h2
                id="features-heading"
                className="text-ink text-2xl font-semibold tracking-[-0.025em] sm:text-3xl"
              >
                Access control that lives on the server, not in the interface.
              </h2>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left 7 cols: visual request pipeline blueprint */}
              <div className="surface-card border-line bg-canvas rounded-xl border p-6 sm:p-8 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
                  <div className="flex items-center gap-2">
                    <Database
                      className="text-brand size-4"
                      aria-hidden="true"
                    />
                    <span className="text-ink text-sm font-semibold">
                      Every request path
                    </span>
                  </div>
                  <code className="border-line bg-surface-2 text-ink-muted rounded-sm border px-2 py-0.5 font-mono text-[11px]">
                    GET /api/documents/[id]/download
                  </code>
                </div>
                <ol className="divide-line border-line divide-y border-t">
                  {PIPELINE_STEPS.map((item, idx) => (
                    <li
                      key={item.step}
                      className="hover:bg-surface/80 flex items-start gap-3 py-3.5 transition-colors duration-(--duration-fast)"
                    >
                      <span className="border-line bg-surface-2 text-ink-muted mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`font-mono text-xs font-semibold ${item.tone}`}>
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
                  <span className="border-success/30 bg-success/10 text-success inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    200 Authorized
                  </span>
                  <span className="border-warning/30 bg-warning/10 text-warning rounded-full border px-2.5 py-0.5">
                    403 View-only download
                  </span>
                  <span className="border-danger/30 bg-danger/10 text-danger rounded-full border px-2.5 py-0.5">
                    404 Stranger or revoked
                  </span>
                </div>
              </div>

              {/* Right 5 cols: clean hairline-divided architectural controls */}
              <div className="divide-line border-line divide-y border-y lg:col-span-5">
                {CONTROL_ROWS.map(({ icon: Icon, tag, title, body }) => (
                  <div
                    key={title}
                    className="group relative py-6 pl-4 transition-colors"
                  >
                    <span
                      className="bg-brand absolute top-6 bottom-6 left-0 w-0.5 origin-top scale-y-0 rounded-full transition-transform duration-(--duration-base) group-hover:scale-y-100"
                      aria-hidden="true"
                    />
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className="text-brand size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-ink-muted font-mono text-[11px] tracking-wider">
                        {tag}
                      </span>
                    </div>
                    <h3 className="text-ink mt-2 text-base font-semibold">
                      {title}
                    </h3>
                    <p className="text-ink-muted mt-1 text-sm leading-relaxed">
                      {body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </section>

        {/* Section 3: How it works horizontal step strip */}
        <section aria-labelledby="how-heading">
          <Reveal className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2
              id="how-heading"
              className="text-ink text-2xl font-semibold tracking-[-0.025em] sm:text-3xl"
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
                    className="bg-linear-to-r from-[var(--brand)] to-[var(--rose)] absolute -top-px left-0 h-0.5 w-full origin-left scale-x-0 transition-transform duration-(--duration-slow) ease-(--ease-out) group-hover:scale-x-100"
                    aria-hidden="true"
                  />
                  <span className="text-gradient font-mono text-sm font-semibold">
                    {step.n}
                  </span>
                  <h3 className="text-ink group-hover:text-brand text-lg font-semibold transition-colors duration-(--duration-fast)">
                    {step.title}
                  </h3>
                  <p className="text-ink-muted text-sm leading-relaxed">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {/* Section 4: Negative boundary manifesto */}
        <section>
          <Reveal className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
            <div className="gradient-border text-ink relative grid gap-8 overflow-hidden rounded-xl p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
              <div
                className="pointer-events-none absolute -right-24 -bottom-24 size-72 rounded-full bg-[var(--rose)] opacity-15 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative space-y-3">
                <EyeOff className="text-rose size-6" aria-hidden="true" />
                <h2 className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
                  What TrustVault never does
                </h2>
                <p className="text-ink-muted max-w-md text-sm leading-relaxed">
                  Every file request goes through the application and its
                  permission check. Nothing bypasses it.
                </p>
              </div>
              <ul className="stagger-list relative grid gap-3 sm:grid-cols-2">
                {NOT_DONE.map((item) => (
                  <li
                    key={item}
                    className="group/ban border-line bg-canvas/65 hover:border-rose/50 hover:bg-canvas/90 flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm transition-[border-color,background-color,transform] duration-(--duration-fast) hover:-translate-y-0.5"
                  >
                    <Ban
                      className="text-rose size-4 shrink-0 transition-transform duration-(--duration-fast) group-hover/ban:scale-110"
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

      <footer className="border-line border-t">
        <div className="text-ink-muted mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo />
          <p>Built for confidential document sharing.</p>
        </div>
      </footer>
    </div>
  );
}
