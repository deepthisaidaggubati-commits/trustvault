import { redirect } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function DocumentsPlaceholderPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Documents</h1>
        <p className="text-muted-foreground text-sm">
          Signed in as{' '}
          <span className="text-foreground font-mono">{user.email}</span>
        </p>
      </div>

      <Card className="border-border shadow-none">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Vault ready for Phase 4
          </CardTitle>
          <CardDescription>
            Authentication is active. Document upload, encryption, viewing, and
            sharing will be enabled in Phase 4 and Phase 5.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground text-sm">
          Your session is stored server-side and scoped by an HttpOnly cookie.
        </CardContent>
      </Card>
    </div>
  );
}
