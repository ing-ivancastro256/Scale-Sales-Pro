'use client';

import type { Funnel, FunnelPage } from '@/types/database';
import { createSampleB21Document } from '@/domain/builder/sample-document';
import { migratePageDocument } from '@/domain/builder/migrations';
import type { PageDocument, PageSettings } from '@/domain/builder/schema';
import { localPrefsStore } from '@/lib/db/local-storage';
import { localRepositories } from '@/repositories/local';
import { ensureDatabaseSeeded } from '@/repositories/seed';
import { loadBuilderReferences } from './builder';

export interface ResolvedPreviewPage {
  source: 'demo_sample' | 'funnel_page';
  funnelSlug: string;
  pageSlug: string;
  pageName: string;
  funnelName: string;
  locale: 'es' | 'en';
  document: PageDocument | null;
  settings: PageSettings;
  siblingPages: FunnelPage[];
  currentPageId: string | null;
  funnel?: Funnel;
  migratedFrom: number | null;
  refs?: {
    forms: Array<{ id: string; name: string; form_type: string }>;
    appointmentTypes: Array<{ id: string; name: string; duration_minutes: number }>;
    popups: Array<{ id: string; name: string }>;
  };
}

export async function resolvePreviewPage(
  funnelSlug: string,
  pageSlug: string,
): Promise<ResolvedPreviewPage | null> {
  await ensureDatabaseSeeded();
  const preferredLocale = localPrefsStore.getPreAuthLocale() ?? 'es';

  if (funnelSlug === 'demo' && pageSlug === 'sample-b21') {
    const sample = createSampleB21Document(preferredLocale);
    const migrated = migratePageDocument(sample, sample.settings, sample.settings?.seo.title ?? '');
    return {
      source: 'demo_sample',
      funnelSlug,
      pageSlug,
      pageName: preferredLocale === 'es' ? 'Ejemplo B2.1' : 'B2.1 Sample',
      funnelName: 'Demo',
      locale: preferredLocale,
      document: migrated.document,
      settings: migrated.settings,
      siblingPages: [],
      currentPageId: null,
      migratedFrom: migrated.migratedFrom,
    };
  }

  const activeOrgId = localPrefsStore.getActiveOrgId();
  if (!activeOrgId) return null;

  const funnels = await localRepositories.funnels.listByOrganization(activeOrgId);
  const funnel = funnels.find((f) => f.slug === funnelSlug);
  if (!funnel) return null;

  const allPages = await localRepositories.funnelPages.listByOrganization(activeOrgId);
  const siblingPages = allPages
    .filter((p) => p.funnel_id === funnel.id)
    .sort((a, b) => a.position - b.position);

  const page = siblingPages.find((p) => p.slug === pageSlug);
  if (!page) return null;

  const migrated = migratePageDocument(page.draft_content, page.settings, page.name);
  const refs = await loadBuilderReferences(activeOrgId);
  return {
    source: 'funnel_page',
    funnelSlug: funnel.slug,
    pageSlug: page.slug,
    pageName: page.name,
    funnelName: funnel.name,
    locale: page.locale === 'en' ? 'en' : 'es',
    document: migrated.document,
    settings: migrated.settings,
    siblingPages,
    currentPageId: page.id,
    funnel,
    migratedFrom: migrated.migratedFrom,
    refs: {
      forms: refs.forms.map((f) => ({ id: f.id, name: f.name, form_type: f.form_type })),
      appointmentTypes: refs.appointmentTypes.map((a) => ({
        id: a.id,
        name: a.name,
        duration_minutes: a.duration_minutes,
      })),
      popups: refs.popups.map((p) => ({ id: p.id, name: p.name })),
    },
  };
}
