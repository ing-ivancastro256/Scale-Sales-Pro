import { SharedFunnelView } from '@/components/builder/shared-funnel-view';

interface ShareRouteProps {
  params: Promise<{
    token: string;
  }>;
}

export default async function ShareFunnelPage({ params }: ShareRouteProps) {
  const { token } = await params;
  return <SharedFunnelView token={token} />;
}
