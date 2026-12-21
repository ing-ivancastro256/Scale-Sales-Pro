'use client';

import type {
  Funnel,
  FunnelPage,
  FunnelPageType,
  JsonObject,
  PlanEntitlement,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  type PageDocument,
  type PageSettings,
} from '@/domain/builder/schema';
import { migratePageDocument } from '@/domain/builder/migrations';
import { clonePageDocumentForInsert } from '@/domain/builder/library';
import { remapSpecificPageLinks } from '@/domain/builder/publishing';
import {
  buildBlankPageDocument,
  buildUniqueSlug,
  reorderFunnelPages,
  sortFunnelPages,
} from '@/domain/funnels';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { clearLocalRecoveryCopy, publishPageSnapshot } from './publishing';

export interface FunnelLimitError {
  code: 'funnel_limit' | 'page_limit';
  used: number;
  limit: number;
  requested: number;
}

export type FunnelActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: FunnelLimitError | { code: 'invalid_name' | 'not_found' } };

export async function createEmptyFunnel(params: {
  organizationId: string;
  name: string;
  slug?: string;
  description?: string;
  locale: 'es' | 'en';
  includeInitialPage: boolean;
  initialPageName?: string;
  entitlements: PlanEntitlement[];
}): Promise<FunnelActionResult<{ funnel: Funnel; pages: FunnelPage[] }>> {
  const trimmedName = params.name.trim();
  if (!trimmedName) {
    return { ok: false, error: { code: 'invalid_name' } };
  }

  const [existingFunnels, existingPages] = await Promise.all([
    localRepositories.funnels.listByOrganization(params.organizationId),
    localRepositories.funnelPages.listByOrganization(params.organizationId),
  ]);

  const funnelLimit = evaluateNumericLimit(
    params.entitlements,
    'max_funnels',
    existingFunnels.length,
  );
  if (!funnelLimit.canAddMore) {
    return {
      ok: false,
      error: {
        code: 'funnel_limit',
        used: funnelLimit.used,
        limit: funnelLimit.limit ?? 0,
        requested: 1,
      },
    };
  }

  if (params.includeInitialPage) {
    const pageLimit = evaluateNumericLimit(
      params.entitlements,
      'max_pages',
      existingPages.length,
    );
    if (!pageLimit.canAddMore) {
      return {
        ok: false,
        error: {
          code: 'page_limit',
          used: pageLimit.used,
          limit: pageLimit.limit ?? 0,
          requested: 1,
        },
      };
    }
  }

  const ts = nowUtc();
  const funnelSlug = buildUniqueSlug(
    params.slug?.trim() || trimmedName,
    existingFunnels.map((f) => f.slug),
    'embudo',
  );

  const funnel: Funnel = {
    id: generateId(),
    organization_id: params.organizationId,
    name: trimmedName,
    slug: funnelSlug,
    status: 'draft',
    description: params.description?.trim() || null,
    locale: params.locale,
    custom_domain_id: null,
    source_resource_id: null,
    cloned_from_funnel_id: null,
    published_at: null,
    created_at: ts,
    updated_at: ts,
  };
  await localRepositories.funnels.upsert(funnel);

  const pages: FunnelPage[] = [];
  if (params.includeInitialPage) {
    const pageName =
      params.initialPageName?.trim() || (params.locale === 'en' ? 'Landing' : 'Captura');
    const doc = buildBlankPageDocument(pageName, 'landing', params.locale);
    const page: FunnelPage = {
      id: generateId(),
      organization_id: params.organizationId,
      funnel_id: funnel.id,
      name: pageName,
      page_type: 'landing',
      position: 0,
      slug: params.locale === 'en' ? 'landing' : 'captura',
      status: 'draft',
      locale: params.locale,
      settings: doc.settings as unknown as JsonObject,
      draft_content: doc as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      published_snapshot_id: null,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.funnelPages.upsert(page);
    pages.push(page);
  }

  return { ok: true, data: { funnel, pages } };
}

export async function updateFunnelMetadata(
  funnel: Funnel,
  allFunnels: Funnel[],
  patch: {
    name?: string;
    slug?: string;
    description?: string | null;
    status?: Funnel['status'];
  },
): Promise<FunnelActionResult<Funnel>> {
  const nextName = patch.name !== undefined ? patch.name.trim() : funnel.name;
  if (!nextName) return { ok: false, error: { code: 'invalid_name' } };

  const otherSlugs = allFunnels.filter((f) => f.id !== funnel.id).map((f) => f.slug);
  const nextSlug =
    patch.slug !== undefined
      ? buildUniqueSlug(patch.slug.trim() || nextName, otherSlugs, 'embudo')
      : funnel.slug;

  const updated: Funnel = {
    ...funnel,
    name: nextName,
    slug: nextSlug,
    description:
      patch.description !== undefined ? patch.description?.trim() || null : funnel.description,
    status: patch.status ?? funnel.status,
    updated_at: nowUtc(),
  };
  const saved = await localRepositories.funnels.upsert(updated);
  return { ok: true, data: saved };
}

/**
 * Duplica un embudo completo como copia independiente dentro de la misma organización.
 * Copia estructura JSON y páginas con IDs nuevos; NO copia contactos, métricas,
 * snapshots publicados ni enlaces compartidos (Anexo A §7).
 */
export async function duplicateFunnel(params: {
  funnel: Funnel;
  organizationId: string;
  copySuffix: string;
  entitlements: PlanEntitlement[];
}): Promise<FunnelActionResult<{ funnel: Funnel; pages: FunnelPage[] }>> {
  const [existingFunnels, existingPages] = await Promise.all([
    localRepositories.funnels.listByOrganization(params.organizationId),
    localRepositories.funnelPages.listByOrganization(params.organizationId),
  ]);

  const sourcePages = sortFunnelPages(
    existingPages.filter((p) => p.funnel_id === params.funnel.id),
  );

  const funnelLimit = evaluateNumericLimit(
    params.entitlements,
    'max_funnels',
    existingFunnels.length,
  );
  if (!funnelLimit.canAddMore) {
    return {
      ok: false,
      error: {
        code: 'funnel_limit',
        used: funnelLimit.used,
        limit: funnelLimit.limit ?? 0,
        requested: 1,
      },
    };
  }

  const pageLimit = evaluateNumericLimit(
    params.entitlements,
    'max_pages',
    existingPages.length,
  );
  if (!pageLimit.isUnlimited && pageLimit.limit !== null) {
    if (existingPages.length + sourcePages.length > pageLimit.limit) {
      return {
        ok: false,
        error: {
          code: 'page_limit',
          used: existingPages.length,
          limit: pageLimit.limit,
          requested: sourcePages.length,
        },
      };
    }
  }

  const ts = nowUtc();
  const nextName = `${params.funnel.name} (${params.copySuffix})`;
  const nextSlug = buildUniqueSlug(
    `${params.funnel.slug}-copia`,
    existingFunnels.map((f) => f.slug),
    'embudo',
  );

  const clonedFunnel: Funnel = {
    id: generateId(),
    organization_id: params.organizationId,
    name: nextName,
    slug: nextSlug,
    status: 'draft',
    description: params.funnel.description,
    locale: params.funnel.locale,
    custom_domain_id: null,
    source_resource_id: params.funnel.source_resource_id,
    cloned_from_funnel_id: params.funnel.id,
    published_at: null,
    created_at: ts,
    updated_at: ts,
  };
  await localRepositories.funnels.upsert(clonedFunnel);

  const pageIdMap = new Map<string, string>();
  for (const p of sourcePages) pageIdMap.set(p.id, generateId());

  const clonedPages: FunnelPage[] = [];
  for (let i = 0; i < sourcePages.length; i += 1) {
    const src = sourcePages[i];
    const migrated = migratePageDocument(src.draft_content, src.settings, src.name);
    const baseDoc = migrated.document
      ? clonePageDocumentForInsert(migrated.document, migrated.settings)
      : buildBlankPageDocument(src.name, src.page_type, src.locale === 'en' ? 'en' : 'es');
    remapSpecificPageLinks(baseDoc, pageIdMap);

    const newPage: FunnelPage = {
      id: pageIdMap.get(src.id) ?? generateId(),
      organization_id: params.organizationId,
      funnel_id: clonedFunnel.id,
      name: src.name,
      page_type: src.page_type,
      position: i,
      slug: src.slug,
      status: 'draft',
      locale: src.locale,
      settings: (baseDoc.settings ?? migrated.settings) as unknown as JsonObject,
      draft_content: baseDoc as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      published_snapshot_id: null,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.funnelPages.upsert(newPage);
    clonedPages.push(newPage);
  }

  return { ok: true, data: { funnel: clonedFunnel, pages: clonedPages } };
}

export async function deleteFunnelWithChildren(
  organizationId: string,
  funnelId: string,
): Promise<void> {
  const [allPages, shares] = await Promise.all([
    localRepositories.funnelPages.listByOrganization(organizationId),
    localRepositories.funnelShares.listByFunnel(organizationId, funnelId),
  ]);

  const targetPages = allPages.filter((p) => p.funnel_id === funnelId);
  for (const page of targetPages) {
    const [versions, snapshots] = await Promise.all([
      localRepositories.pageVersions.listByPage(organizationId, page.id),
      localRepositories.publishedSnapshots.listByPage(organizationId, page.id),
    ]);
    for (const v of versions) {
      await localRepositories.pageVersions.delete(organizationId, v.id);
    }
    for (const s of snapshots) {
      await localRepositories.publishedSnapshots.delete(organizationId, s.id);
    }
    clearLocalRecoveryCopy(page.id);
    await localRepositories.funnelPages.delete(organizationId, page.id);
  }

  for (const share of shares) {
    await localRepositories.funnelShares.delete(organizationId, share.id);
  }

  await localRepositories.funnels.delete(organizationId, funnelId);
}

export async function createFunnelPage(params: {
  funnel: Funnel;
  siblingPages: FunnelPage[];
  name: string;
  pageType: FunnelPageType;
  slug?: string;
  locale: 'es' | 'en';
  entitlements: PlanEntitlement[];
}): Promise<FunnelActionResult<FunnelPage>> {
  const trimmedName = params.name.trim();
  if (!trimmedName) return { ok: false, error: { code: 'invalid_name' } };

  const allPages = await localRepositories.funnelPages.listByOrganization(
    params.funnel.organization_id,
  );
  const pageLimit = evaluateNumericLimit(
    params.entitlements,
    'max_pages',
    allPages.length,
  );
  if (!pageLimit.canAddMore) {
    return {
      ok: false,
      error: {
        code: 'page_limit',
        used: pageLimit.used,
        limit: pageLimit.limit ?? 0,
        requested: 1,
      },
    };
  }

  const slug = buildUniqueSlug(
    params.slug?.trim() || trimmedName,
    params.siblingPages.map((p) => p.slug),
    params.pageType,
  );
  const doc = buildBlankPageDocument(trimmedName, params.pageType, params.locale);
  const ts = nowUtc();

  const page: FunnelPage = {
    id: generateId(),
    organization_id: params.funnel.organization_id,
    funnel_id: params.funnel.id,
    name: trimmedName,
    page_type: params.pageType,
    position: params.siblingPages.length,
    slug,
    status: 'draft',
    locale: params.locale,
    settings: doc.settings as unknown as JsonObject,
    draft_content: doc as unknown as JsonObject,
    schema_version: CURRENT_SCHEMA_VERSION,
    published_snapshot_id: null,
    created_at: ts,
    updated_at: ts,
  };
  const saved = await localRepositories.funnelPages.upsert(page);
  return { ok: true, data: saved };
}

export async function updateFunnelPageMetadata(
  page: FunnelPage,
  siblingPages: FunnelPage[],
  patch: {
    name?: string;
    slug?: string;
    pageType?: FunnelPageType;
  },
): Promise<FunnelActionResult<FunnelPage>> {
  const nextName = patch.name !== undefined ? patch.name.trim() : page.name;
  if (!nextName) return { ok: false, error: { code: 'invalid_name' } };

  const otherSlugs = siblingPages.filter((p) => p.id !== page.id).map((p) => p.slug);
  const nextSlug =
    patch.slug !== undefined
      ? buildUniqueSlug(patch.slug.trim() || nextName, otherSlugs, patch.pageType ?? page.page_type)
      : page.slug;

  const updated: FunnelPage = {
    ...page,
    name: nextName,
    slug: nextSlug,
    page_type: patch.pageType ?? page.page_type,
    updated_at: nowUtc(),
  };
  const saved = await localRepositories.funnelPages.upsert(updated);
  return { ok: true, data: saved };
}

export async function duplicateFunnelPage(params: {
  page: FunnelPage;
  siblingPages: FunnelPage[];
  copySuffix: string;
  entitlements: PlanEntitlement[];
}): Promise<FunnelActionResult<FunnelPage>> {
  const allPages = await localRepositories.funnelPages.listByOrganization(
    params.page.organization_id,
  );
  const pageLimit = evaluateNumericLimit(
    params.entitlements,
    'max_pages',
    allPages.length,
  );
  if (!pageLimit.canAddMore) {
    return {
      ok: false,
      error: {
        code: 'page_limit',
        used: pageLimit.used,
        limit: pageLimit.limit ?? 0,
        requested: 1,
      },
    };
  }

  const migrated = migratePageDocument(
    params.page.draft_content,
    params.page.settings,
    params.page.name,
  );
  const clonedDoc = migrated.document
    ? clonePageDocumentForInsert(migrated.document, migrated.settings)
    : buildBlankPageDocument(
        params.page.name,
        params.page.page_type,
        params.page.locale === 'en' ? 'en' : 'es',
      );

  const sorted = sortFunnelPages(params.siblingPages);
  const origIdx = sorted.findIndex((p) => p.id === params.page.id);
  const insertPos = origIdx >= 0 ? origIdx + 1 : sorted.length;
  const slug = buildUniqueSlug(
    `${params.page.slug}-copia`,
    sorted.map((p) => p.slug),
    params.page.page_type,
  );
  const ts = nowUtc();

  const copy: FunnelPage = {
    id: generateId(),
    organization_id: params.page.organization_id,
    funnel_id: params.page.funnel_id,
    name: `${params.page.name} (${params.copySuffix})`,
    page_type: params.page.page_type,
    position: insertPos,
    slug,
    status: 'draft',
    locale: params.page.locale,
    settings: (clonedDoc.settings ?? migrated.settings) as unknown as JsonObject,
    draft_content: clonedDoc as unknown as JsonObject,
    schema_version: CURRENT_SCHEMA_VERSION,
    published_snapshot_id: null,
    created_at: ts,
    updated_at: ts,
  };

  const reordered = [...sorted];
  reordered.splice(insertPos, 0, copy);
  for (let i = 0; i < reordered.length; i += 1) {
    const item = reordered[i];
    if (item.id === copy.id || item.position !== i) {
      await localRepositories.funnelPages.upsert({
        ...item,
        position: i,
        updated_at: item.id === copy.id ? ts : item.updated_at,
      });
    }
  }

  return { ok: true, data: { ...copy, position: insertPos } };
}

export async function deleteFunnelPageWithChildren(
  organizationId: string,
  pageId: string,
  siblingPages: FunnelPage[],
): Promise<void> {
  const [versions, snapshots] = await Promise.all([
    localRepositories.pageVersions.listByPage(organizationId, pageId),
    localRepositories.publishedSnapshots.listByPage(organizationId, pageId),
  ]);
  for (const v of versions) {
    await localRepositories.pageVersions.delete(organizationId, v.id);
  }
  for (const s of snapshots) {
    await localRepositories.publishedSnapshots.delete(organizationId, s.id);
  }
  clearLocalRecoveryCopy(pageId);
  await localRepositories.funnelPages.delete(organizationId, pageId);

  const remaining = sortFunnelPages(siblingPages.filter((p) => p.id !== pageId));
  for (let i = 0; i < remaining.length; i += 1) {
    if (remaining[i].position !== i) {
      await localRepositories.funnelPages.upsert({
        ...remaining[i],
        position: i,
      });
    }
  }
}

export async function persistFunnelPageOrder(orderedPages: FunnelPage[]): Promise<void> {
  const ts = nowUtc();
  for (let i = 0; i < orderedPages.length; i += 1) {
    const p = orderedPages[i];
    if (p.position !== i) {
      await localRepositories.funnelPages.upsert({
        ...p,
        position: i,
        updated_at: ts,
      });
    }
  }
}

export async function moveFunnelPagePosition(
  siblingPages: FunnelPage[],
  pageId: string,
  direction: 'up' | 'down',
): Promise<FunnelPage[]> {
  const next = reorderFunnelPages(siblingPages, pageId, direction);
  await persistFunnelPageOrder(next);
  return next;
}

export async function publishAllFunnelPages(params: {
  funnel: Funnel;
  pages: FunnelPage[];
  userId: string;
}): Promise<{ publishedCount: number }> {
  const sorted = sortFunnelPages(params.pages);
  let activeFunnel = params.funnel;
  let publishedCount = 0;

  for (const page of sorted) {
    const migrated = migratePageDocument(page.draft_content, page.settings, page.name);
    if (!migrated.document) continue;
    const res = await publishPageSnapshot({
      page,
      funnel: activeFunnel,
      document: migrated.document as PageDocument,
      settings: migrated.settings as PageSettings,
      meta: { name: page.name, slug: page.slug },
      userId: params.userId,
    });
    if (res.funnel) activeFunnel = res.funnel;
    publishedCount += 1;
  }

  return { publishedCount };
}
