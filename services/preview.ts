'use client';

import type {
  Appointment,
  AppointmentType,
  AvailabilityRule,
  BlockedDate,
  Form,
  Funnel,
  FunnelPage,
  LibraryResource,
} from '@/types/database';
import { createSampleB21Document } from '@/domain/builder/sample-document';
import { migratePageDocument } from '@/domain/builder/migrations';
import type { PageDocument, PageSettings } from '@/domain/builder/schema';
import { localPrefsStore } from '@/lib/db/local-storage';
import { localRepositories } from '@/repositories/local';
import { ensureDatabaseSeeded } from '@/repositories/seed';
import { loadBuilderReferences } from './builder';

export interface ResolvedPreviewPage {
  source: 'demo_sample' | 'published_snapshot' | 'draft_preview' | 'not_published';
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
  publishedAt?: string | null;
  refs?: {
    forms: Array<{ id: string; name: string; form_type: string }>;
    fullForms?: Form[];
    appointmentTypes: Array<{ id: string; name: string; duration_minutes: number }>;
    calendarData?: {
      appointmentTypes: AppointmentType[];
      rules: AvailabilityRule[];
      blockedDates: BlockedDate[];
      appointments: Appointment[];
    };
    popups: Array<{ id: string; name: string }>;
  };
  popupResources: LibraryResource[];
}

/**
 * Resuelve la ruta pública `/preview/[funnelSlug]/[pageSlug]`.
 * Regla B4 (Anexo C §14): la vista pública sirve ÚNICAMENTE el último
 * `published_snapshot` publicado, nunca el borrador (salvo `?mode=draft`).
 */
export async function resolvePreviewPage(
  funnelSlug: string,
  pageSlug: string,
  options?: { allowDraftPreview?: boolean },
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
      popupResources: [],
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

  const [refs, availabilityRules, blockedDates, appointments] = await Promise.all([
    loadBuilderReferences(activeOrgId),
    localRepositories.availabilityRules.listByOrganization(activeOrgId),
    localRepositories.blockedDates.listByOrganization(activeOrgId),
    localRepositories.appointments.listByOrganization(activeOrgId),
  ]);
  const baseRefs = {
    forms: refs.forms.map((f) => ({ id: f.id, name: f.name, form_type: f.form_type })),
    fullForms: refs.forms,
    appointmentTypes: refs.appointmentTypes.map((a) => ({
      id: a.id,
      name: a.name,
      duration_minutes: a.duration_minutes,
    })),
    calendarData: {
      appointmentTypes: refs.appointmentTypes,
      rules: availabilityRules,
      blockedDates,
      appointments,
    },
    popups: refs.popups.map((p) => ({ id: p.id, name: p.name })),
  };

  // Explicit draft preview requested from the editor
  if (options?.allowDraftPreview) {
    const migrated = migratePageDocument(page.draft_content, page.settings, page.name);
    return {
      source: 'draft_preview',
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
      refs: baseRefs,
      popupResources: refs.popups,
    };
  }

  // Public view: serve strictly the latest published_snapshot (never draft!)
  const snapshots = await localRepositories.publishedSnapshots.listByPage(activeOrgId, page.id);
  const snapshot =
    (page.published_snapshot_id
      ? snapshots.find((s) => s.id === page.published_snapshot_id)
      : null) ??
    snapshots[0] ??
    null;

  if (!snapshot) {
    const fallbackMigrated = migratePageDocument(page.draft_content, page.settings, page.name);
    return {
      source: 'not_published',
      funnelSlug: funnel.slug,
      pageSlug: page.slug,
      pageName: page.name,
      funnelName: funnel.name,
      locale: page.locale === 'en' ? 'en' : 'es',
      document: null,
      settings: fallbackMigrated.settings,
      siblingPages,
      currentPageId: page.id,
      funnel,
      migratedFrom: fallbackMigrated.migratedFrom,
      publishedAt: null,
      refs: baseRefs,
      popupResources: refs.popups,
    };
  }

  const migrated = migratePageDocument(snapshot.content, page.settings, page.name);
  return {
    source: 'published_snapshot',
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
    publishedAt: snapshot.published_at,
    refs: baseRefs,
    popupResources: refs.popups,
  };
}
