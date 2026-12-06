import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { PageContainer } from '@/components/page-container';
import { SiteHeader } from '@/components/site-header';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  // UX redirect only; every service and API route enforces requireUser() independently.
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader user={user} />
      <PageContainer>{children}</PageContainer>
    </div>
  );
}
