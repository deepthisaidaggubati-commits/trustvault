import type { ReactNode } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { Logo } from '@/components/ds/logo';
import { VaultArt } from '@/components/ds/vault-art';

// Facts only: each line describes a control that exists in this codebase.
const FACTS = [
  'Files are encrypted at rest with AES-256-GCM.',
  'Access is checked on the server for every request.',
  'Revoking a share takes effect on the next request.',
  'Every upload, share, view and denial is written to an append-only log.',
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link
          href="/"
          aria-label="TrustVault home"
          className="w-fit rounded-md"
        >
          <Logo />
        </Link>
        <main
          id="main"
          className="flex flex-1 items-center justify-center py-12"
        >
          {children}
        </main>
      </div>
      <aside className="border-line bg-surface relative hidden flex-col justify-between overflow-hidden border-l p-12 lg:flex">
        <div className="bg-aurora" aria-hidden="true" />
        <div className="bg-dot-grid absolute inset-0" aria-hidden="true" />
        <VaultArt className="animate-float relative mx-auto w-full max-w-md" />
        <div className="relative max-w-md space-y-5">
          <p className="text-ink text-xl font-semibold tracking-[-0.02em]">
            Confidential documents, shared with{' '}
            <span className="text-gradient">exactly the people you name.</span>
          </p>
          <ul className="space-y-2.5">
            {FACTS.map((fact) => (
              <li key={fact} className="text-ink-muted flex gap-2.5 text-sm">
                <Check
                  className="text-brand mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
