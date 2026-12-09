import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { AuthLayout } from '@/components/auth-layout';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect('/documents');
  }

  return (
    <AuthLayout>
      <AuthForm mode="login" />
    </AuthLayout>
  );
}
