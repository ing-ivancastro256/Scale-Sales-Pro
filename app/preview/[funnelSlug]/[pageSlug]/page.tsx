import { PublicPageView } from '@/components/builder/public-page-view';

interface PreviewRouteProps {
  params: Promise<{
    funnelSlug: string;
    pageSlug: string;
  }>;
  searchParams: Promise<{
    mode?: string;
  }>;
}

export default async function PreviewPage({ params, searchParams }: PreviewRouteProps) {
  const { funnelSlug, pageSlug } = await params;
  const { mode } = await searchParams;
  return (
    <PublicPageView
      funnelSlug={funnelSlug}
      pageSlug={pageSlug}
      allowDraftPreview={mode === 'draft'}
    />
  );
}
