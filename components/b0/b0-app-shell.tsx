'use client';

import { useApp } from '@/components/providers/app-providers';
import { AuthScreen } from '@/components/b0/auth-screen';
import { OnboardingScreen } from '@/components/b0/onboarding-screen';
import { B0Workspace } from '@/components/b0/b0-workspace';
import { BrandMark } from '@/components/ui/brand-mark';

export function B0AppShell() {
  const { isReady, session, t } = useApp();

  if (!isReady) {
    return (
      <div className="min-h-screen bg-surface-canvas flex flex-col items-center justify-center gap-4">
        <BrandMark />
        <p className="text-[13px] text-text-secondary">{t.common.loading}</p>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (!session.onboardingCompleted) {
    return <OnboardingScreen />;
  }

  return <B0Workspace />;
}
