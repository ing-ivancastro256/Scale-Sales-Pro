import { PublicBookingView } from '@/components/calendar/public-booking-view';

interface BookRouteProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function BookPublicPage({ params }: BookRouteProps) {
  const { slug } = await params;
  return <PublicBookingView slug={slug} />;
}
