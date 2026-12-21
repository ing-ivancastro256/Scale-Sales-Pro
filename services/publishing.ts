'use client';

import type {
  Funnel,
  FunnelPage,
  JsonObject,
  PageVersion,
  PublishedSnapshot,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  type PageDocument,
  type PageSettings,
} from '@/domain/builder/schema';
import {
  computeVersionIdsToPrune,
  hasUnpublishedDraftChanges,
  shouldCreateAutosaveVersion,
} from '@/domain/builder/publishing';
import { localPrefsStore, type LocalRecoveryDraft } from '@/lib/db/local-storage';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { savePageDraft } from './builder';

export interface PagePublicationInfo {
  latestSnapshot: PublishedSnapshot | null;
  versions: PageVersion[];
  hasUnpublishedChanges: boolean;
}

export function saveLocalRecoveryCopy(
  pageId: string,
  doc: PageDocument,
  settings: PageSettings,
  name: string,
  slug: string,
): void {
  localPrefsStore.setRecoveryDraft(pageId, {
    doc,
    settings,
    name,
    slug,
    savedAt: nowUtc(),
  });
}

export function readNewerRecoveryCopy(
  page: FunnelPage,
): LocalRecoveryDraft | null {
  const recovery = localPrefsStore.getRecoveryDraft(page.id);
  if (!recovery) return null;
  const recMs = Date.parse(recovery.savedAt);
  const pageMs = Date.parse(page.updated_at);
  if (!Number.isFinite(recMs)) return null;
  if (Number.isFinite(pageMs) && recMs <= pageMs) return null;
  return recovery;
}

export function clearLocalRecoveryCopy(pageId: string): void {
  localPrefsStore.clearRecoveryDraft(pageId);
}

export async function loadPagePublicationInfo(
  page: FunnelPage,
  currentDoc: PageDocument,
  currentSettings: PageSettings,
): Promise<PagePublicationInfo> {
  const [versions, snapshots] = await Promise.all([
    localRepositories.pageVersions.listByPage(page.organization_id, page.id),
    localRepositories.publishedSnapshots.listByPage(page.organization_id, page.id),
  ]);

  const latestSnapshot =
    (page.published_snapshot_id
      ? snapshots.find((s) => s.id === page.published_snapshot_id)
      : null) ??
    snapshots[0] ??
    null;

  return {
    latestSnapshot,
    versions,
    hasUnpublishedChanges:
      page.status !== 'published' ||
      !latestSnapshot ||
      hasUnpublishedDraftChanges(currentDoc, currentSettings, latestSnapshot.content),
  };
}

async function appendPageVersionAndPrune(params: {
  organizationId: string;
  pageId: string;
  userId: string;
  doc: PageDocument;
  settings: PageSettings;
  source: PageVersion['source'];
  label?: string | null;
}): Promise<PageVersion> {
  const existing = await localRepositories.pageVersions.listByPage(
    params.organizationId,
    params.pageId,
  );
  const maxNumber = existing.reduce((acc, v) => Math.max(acc, v.version_number), 0);
  const ts = nowUtc();
  const contentClone = JSON.parse(
    JSON.stringify({ ...params.doc, settings: params.settings }),
  ) as JsonObject;

  const version: PageVersion = {
    id: generateId(),
    organization_id: params.organizationId,
    page_id: params.pageId,
    version_number: maxNumber + 1,
    content: contentClone,
    schema_version: CURRENT_SCHEMA_VERSION,
    source: params.source,
    label: params.label?.trim() || null,
    created_by: params.userId,
    created_at: ts,
    updated_at: ts,
  };
  await localRepositories.pageVersions.upsert(version);

  const pruneIds = computeVersionIdsToPrune([version, ...existing]);
  for (const pruneId of pruneIds) {
    await localRepositories.pageVersions.delete(params.organizationId, pruneId);
  }

  return version;
}

/**
 * Guarda el borrador en `funnel_pages` y gestiona el historial en `page_versions`.
 * Guardar NUNCA publica ni toca `published_snapshots`.
 */
export async function savePageDraftAndVersion(params: {
  page: FunnelPage;
  document: PageDocument;
  settings: PageSettings;
  meta: { name: string; slug: string };
  userId: string;
  source: 'manual' | 'autosave';
  label?: string;
}): Promise<{ page: FunnelPage; createdVersion: PageVersion | null }> {
  const updatedPage = await savePageDraft(
    params.page,
    params.document,
    params.settings,
    params.meta,
  );

  let createdVersion: PageVersion | null = null;
  if (params.source === 'manual') {
    createdVersion = await appendPageVersionAndPrune({
      organizationId: updatedPage.organization_id,
      pageId: updatedPage.id,
      userId: params.userId,
      doc: params.document,
      settings: params.settings,
      source: 'manual',
      label: params.label ?? null,
    });
  } else {
    const existing = await localRepositories.pageVersions.listByPage(
      updatedPage.organization_id,
      updatedPage.id,
    );
    if (shouldCreateAutosaveVersion(existing)) {
      createdVersion = await appendPageVersionAndPrune({
        organizationId: updatedPage.organization_id,
        pageId: updatedPage.id,
        userId: params.userId,
        doc: params.document,
        settings: params.settings,
        source: 'autosave',
        label: null,
      });
    }
  }

  clearLocalRecoveryCopy(updatedPage.id);
  return { page: updatedPage, createdVersion };
}

/**
 * Publica la página creando un `published_snapshot` inmutable separado del borrador,
 * actualizando `funnel_pages.published_snapshot_id` y creando una versión `publish`.
 */
export async function publishPageSnapshot(params: {
  page: FunnelPage;
  funnel?: Funnel;
  document: PageDocument;
  settings: PageSettings;
  meta: { name: string; slug: string };
  userId: string;
}): Promise<{
  page: FunnelPage;
  funnel?: Funnel;
  snapshot: PublishedSnapshot;
  version: PageVersion;
}> {
  const savedDraft = await savePageDraft(
    params.page,
    params.document,
    params.settings,
    params.meta,
  );

  const ts = nowUtc();
  const snapshotContent = JSON.parse(
    JSON.stringify({ ...params.document, settings: params.settings }),
  ) as JsonObject;

  const snapshot: PublishedSnapshot = {
    id: generateId(),
    organization_id: savedDraft.organization_id,
    page_id: savedDraft.id,
    content: snapshotContent,
    schema_version: CURRENT_SCHEMA_VERSION,
    published_by: params.userId,
    published_at: ts,
    created_at: ts,
    updated_at: ts,
  };
  await localRepositories.publishedSnapshots.upsert(snapshot);

  const publishedPage: FunnelPage = {
    ...savedDraft,
    status: 'published',
    published_snapshot_id: snapshot.id,
    updated_at: ts,
  };
  await localRepositories.funnelPages.upsert(publishedPage);

  let updatedFunnel: Funnel | undefined = params.funnel;
  if (params.funnel && params.funnel.status !== 'published') {
    updatedFunnel = {
      ...params.funnel,
      status: 'published',
      published_at: params.funnel.published_at ?? ts,
      updated_at: ts,
    };
    await localRepositories.funnels.upsert(updatedFunnel);
  }

  const version = await appendPageVersionAndPrune({
    organizationId: publishedPage.organization_id,
    pageId: publishedPage.id,
    userId: params.userId,
    doc: params.document,
    settings: params.settings,
    source: 'publish',
    label: null,
  });

  clearLocalRecoveryCopy(publishedPage.id);
  return { page: publishedPage, funnel: updatedFunnel, snapshot, version };
}

/**
 * Restaura una versión anterior como nuevo borrador y crea una NUEVA versión
 * (`source: 'restore'`) sin borrar ni sobrescribir el historial existente.
 */
export async function restorePageVersion(params: {
  page: FunnelPage;
  version: PageVersion;
  userId: string;
}): Promise<{
  page: FunnelPage;
  document: PageDocument;
  settings: PageSettings;
  newVersion: PageVersion;
}> {
  const raw = JSON.parse(JSON.stringify(params.version.content)) as PageDocument;
  const restoredSettings = (raw.settings ?? params.page.settings) as PageSettings;
  const restoredDoc: PageDocument = {
    schema_version: CURRENT_SCHEMA_VERSION,
    settings: restoredSettings,
    sections: Array.isArray(raw.sections) ? raw.sections : [],
  };

  const updatedPage = await savePageDraft(
    params.page,
    restoredDoc,
    restoredSettings,
    { name: params.page.name, slug: params.page.slug },
  );

  const newVersion = await appendPageVersionAndPrune({
    organizationId: updatedPage.organization_id,
    pageId: updatedPage.id,
    userId: params.userId,
    doc: restoredDoc,
    settings: restoredSettings,
    source: 'restore',
    label: `v${params.version.version_number}`,
  });

  clearLocalRecoveryCopy(updatedPage.id);
  return { page: updatedPage, document: restoredDoc, settings: restoredSettings, newVersion };
}
