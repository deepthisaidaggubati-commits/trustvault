import { SiteHeader } from '@/components/site-header';
import { PageContainer } from '@/components/page-container';
import { NotFoundContent } from '@/components/not-found-content';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <PageContainer className="flex flex-col justify-center">
        <NotFoundContent />
      </PageContainer>
    </div>
  );
}
