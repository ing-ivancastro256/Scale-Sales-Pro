'use client';

import React, { useEffect, useState } from 'react';
import type { Funnel, FunnelPage } from '@/types/database';
import { loadBuilderReferences, type BuilderReferences } from '@/services/builder';
import { useApp } from '@/components/providers/app-providers';
import { LibraryBrowser } from './library-browser';
import { CreateFunnelModal } from './create-funnel-modal';

const EMPTY_REFS: BuilderReferences = {
  forms: [],
  appointmentTypes: [],
  stylePresets: [],
  popups: [],
};

interface StandaloneLibraryViewProps {
  onFunnelCreated: (funnel: Funnel, pages: FunnelPage[]) => Promise<void> | void;
  onGoToPlans: () => void;
}

/**
 * Vista independiente del módulo Biblioteca en el panel lateral.
 * Reutiliza el mismo componente LibraryBrowser que el modal del constructor.
 */
export function StandaloneLibraryView({
  onFunnelCreated,
  onGoToPlans,
}: StandaloneLibraryViewProps) {
  const { session, locale } = useApp();
  const [refs, setRefs] = useState<BuilderReferences>(EMPTY_REFS);
  const [wizardOpen, setWizardOpen] = useState(false);

  const orgId = session?.organization.id ?? '';
  const userId = session?.user.id ?? '';

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    loadBuilderReferences(orgId, locale)
      .then((loaded) => {
        if (active) setRefs(loaded);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [orgId, locale]);

  if (!orgId || !userId) return null;

  return (
    <>
      <LibraryBrowser
        mode="standalone"
        organizationId={orgId}
        userId={userId}
        locale={locale}
        refs={refs}
        onOpenNewFunnel={() => setWizardOpen(true)}
        onLibraryChanged={async () => {
          const next = await loadBuilderReferences(orgId, locale);
          setRefs(next);
        }}
      />

      <CreateFunnelModal
        open={wizardOpen}
        organizationId={orgId}
        userId={userId}
        locale={locale}
        onCreated={onFunnelCreated}
        onGoToPlans={onGoToPlans}
        onClose={() => setWizardOpen(false)}
      />
    </>
  );
}
