import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { PageContainer } from '@/components/page-container';
import { SiteHeader } from '@/components/site-header';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/documents');
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <PageContainer className="flex flex-1 items-center justify-center py-12">
        <AuthForm mode="signup" />
      </PageContainer>
    </div>
  );
}
