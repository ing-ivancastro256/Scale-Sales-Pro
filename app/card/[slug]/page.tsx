import { PublicCardView } from '@/components/virtual-card/public-card-view';

interface CardRouteProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    mode?: string;
  }>;
}

export default async function CardPublicPage({ params, searchParams }: CardRouteProps) {
  const { slug } = await params;
  const { mode } = await searchParams;
  return (
    <PublicCardView
      slug={slug}
      allowDraftPreview={mode === 'draft'}
    />
  );
}
