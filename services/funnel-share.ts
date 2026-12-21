'use client';

import type {
  Form,
  Funnel,
  FunnelPage,
  FunnelShare,
  JsonObject,
  LibraryResource,
  PlanEntitlement,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  type PageDocument,
  type PageSettings,
} from '@/domain/builder/schema';
import {
  collectReferencedResourceIds,
  isShareExpired,
  remapClonedDocumentReferences,
  remapSpecificPageLinks,
} from '@/domain/builder/publishing';
import { clonePageDocumentForInsert, slugifyResourceName } from '@/domain/builder/library';
import { migratePageDocument } from '@/domain/builder/migrations';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { ensureDatabaseSeeded } from '@/repositories/seed';

export async function listFunnelShares(
  organizationId: string,
  funnelId: string,
): Promise<FunnelShare[]> {
  return localRepositories.funnelShares.listByFunnel(organizationId, funnelId);
}

export async function createFunnelShare(
  organizationId: string,
  funnelId: string,
  expiresInDays: number | null = null,
): Promise<FunnelShare> {
  const ts = nowUtc();
  const token = `ssp_${generateId().replace(/-/g, '').slice(0, 16)}`;
  const expiresAt =
    expiresInDays && expiresInDays > 0
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const share: FunnelShare = {
    id: generateId(),
    organization_id: organizationId,
    funnel_id: funnelId,
    token,
    is_active: true,
    expires_at: expiresAt,
    import_count: 0,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.funnelShares.upsert(share);
}

export async function toggleFunnelShareActive(
  share: FunnelShare,
  isActive: boolean,
): Promise<FunnelShare> {
  const updated: FunnelShare = {
    ...share,
    is_active: isActive,
    updated_at: nowUtc(),
  };
  return localRepositories.funnelShares.upsert(updated);
}

export async function deleteFunnelShare(
  organizationId: string,
  shareId: string,
): Promise<void> {
  return localRepositories.funnelShares.delete(organizationId, shareId);
}

export interface ResolvedSharedFunnel {
  share: FunnelShare;
  funnel: Funnel;
  pages: Array<{
    page: FunnelPage;
    document: PageDocument;
    settings: PageSettings;
  }>;
  forms: Form[];
  popups: LibraryResource[];
}

export type SharedFunnelLoadResult =
  | { status: 'ready'; data: ResolvedSharedFunnel }
  | { status: 'not_found' | 'inactive' | 'expired' };

export async function resolveSharedFunnel(
  token: string,
): Promise<SharedFunnelLoadResult> {
  await ensureDatabaseSeeded();
  const share = await localRepositories.funnelShares.getByToken(token);
  if (!share) return { status: 'not_found' };
  if (!share.is_active) return { status: 'inactive' };
  if (isShareExpired(share.expires_at)) return { status: 'expired' };

  const funnel = await localRepositories.funnels.getById(
    share.organization_id,
    share.funnel_id,
  );
  if (!funnel) return { status: 'not_found' };

  const [allPages, forms, popups] = await Promise.all([
    localRepositories.funnelPages.listByOrganization(share.organization_id),
    localRepositories.forms.listByOrganization(share.organization_id),
    localRepositories.libraryResources.listAvailable(share.organization_id, 'popup'),
  ]);

  const funnelPages = allPages
    .filter((p) => p.funnel_id === funnel.id)
    .sort((a, b) => a.position - b.position);

  const pages = funnelPages
    .map((page) => {
      const migrated = migratePageDocument(page.draft_content, page.settings, page.name);
      if (!migrated.document) return null;
      return {
        page,
        document: migrated.document,
        settings: migrated.settings,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return {
    status: 'ready',
    data: { share, funnel, pages, forms, popups },
  };
}

export interface ImportSharedFunnelResult {
  ok: boolean;
  error?: 'funnel_limit' | 'page_limit' | 'share_invalid';
  limitInfo?: { used: number; limit: number; requested: number };
  funnel?: Funnel;
  pages?: FunnelPage[];
  checklist?: {
    copiedFormsCount: number;
    copiedPopupsCount: number;
    needsCalendarConnection: boolean;
  };
}

/**
 * Importa un embudo compartido como copia independiente (Anexo A §7).
 * - Copia: embudo (`cloned_from_funnel_id`), páginas JSON, estilos/SEO, definiciones de
 *   formularios (sin respuestas), pop-ups usados.
 * - NO copia: dominios, credenciales, contactos, envíos, citas, ventas, tracking ni disponibilidad.
 */
export async function importSharedFunnel(params: {
  token: string;
  targetOrganizationId: string;
  entitlements: PlanEntitlement[];
}): Promise<ImportSharedFunnelResult> {
  const resolved = await resolveSharedFunnel(params.token);
  if (resolved.status !== 'ready') return { ok: false, error: 'share_invalid' };

  const { share, funnel: sourceFunnel, pages: sourcePages, forms: sourceForms, popups: sourcePopups } =
    resolved.data;

  const [existingFunnels, existingPages] = await Promise.all([
    localRepositories.funnels.listByOrganization(params.targetOrganizationId),
    localRepositories.funnelPages.listByOrganization(params.targetOrganizationId),
  ]);

  const funnelLimit = evaluateNumericLimit(
    params.entitlements,
    'max_funnels',
    existingFunnels.length,
  );
  if (!funnelLimit.canAddMore) {
    return {
      ok: false,
      error: 'funnel_limit',
      limitInfo: { used: funnelLimit.used, limit: funnelLimit.limit ?? 0, requested: 1 },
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
        error: 'page_limit',
        limitInfo: {
          used: existingPages.length,
          limit: pageLimit.limit,
          requested: sourcePages.length,
        },
      };
    }
  }

  // Gather referenced form IDs and popup IDs across all pages
  const neededFormIds = new Set<string>();
  const neededPopupIds = new Set<string>();
  for (const entry of sourcePages) {
    const refs = collectReferencedResourceIds(entry.document);
    for (const fId of refs.formIds) neededFormIds.add(fId);
    for (const pId of refs.popupIds) neededPopupIds.add(pId);
  }

  const ts = nowUtc();

  // Copy form definitions ONLY (no submissions, no contacts)
  const formIdMap = new Map<string, string>();
  let copiedFormsCount = 0;
  for (const formId of neededFormIds) {
    const orig = sourceForms.find((f) => f.id === formId);
    if (!orig) continue;
    const nextId = generateId();
    formIdMap.set(orig.id, nextId);
    const clonedForm: Form = {
      id: nextId,
      organization_id: params.targetOrganizationId,
      name: orig.name,
      form_type: orig.form_type,
      status: 'draft',
      locale: orig.locale,
      definition: JSON.parse(JSON.stringify(orig.definition)) as JsonObject,
      scoring_rules: JSON.parse(JSON.stringify(orig.scoring_rules)) as JsonObject,
      qualification_threshold: orig.qualification_threshold,
      on_submit: JSON.parse(JSON.stringify(orig.on_submit)) as JsonObject,
      schema_version: orig.schema_version,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.forms.upsert(clonedForm);
    copiedFormsCount += 1;
  }

  // Copy referenced pop-ups (system pop-ups stay usable by ID; personal ones clone cleanly)
  const popupIdMap = new Map<string, string>();
  let copiedPopupsCount = 0;
  for (const popupId of neededPopupIds) {
    const orig = sourcePopups.find((p) => p.id === popupId);
    if (!orig) continue;
    if (orig.is_system) {
      popupIdMap.set(orig.id, orig.id);
      continue;
    }
    const nextId = generateId();
    popupIdMap.set(orig.id, nextId);
    const clonedPopup: LibraryResource = {
      id: nextId,
      organization_id: params.targetOrganizationId,
      resource_type: 'popup',
      name: orig.name,
      description: orig.description,
      category_id: orig.category_id,
      locale: orig.locale,
      translation_group_id: null,
      content: JSON.parse(JSON.stringify(orig.content)) as JsonObject,
      schema_version: orig.schema_version,
      popup_settings: orig.popup_settings
        ? (JSON.parse(JSON.stringify(orig.popup_settings)) as JsonObject)
        : null,
      thumbnail_path: null,
      is_system: false,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.libraryResources.upsert(clonedPopup);
    copiedPopupsCount += 1;
  }

  // Create unique funnel slug in target org
  const baseSlug = slugifyResourceName(sourceFunnel.name);
  const existingSlugs = new Set(existingFunnels.map((f) => f.slug));
  let funnelSlug = baseSlug;
  let counter = 2;
  while (existingSlugs.has(funnelSlug)) {
    funnelSlug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const newFunnel: Funnel = {
    id: generateId(),
    organization_id: params.targetOrganizationId,
    name: `${sourceFunnel.name} (Importado)`,
    slug: funnelSlug,
    status: 'draft',
    description: sourceFunnel.description,
    locale: sourceFunnel.locale,
    custom_domain_id: null,
    source_resource_id: sourceFunnel.source_resource_id,
    cloned_from_funnel_id: sourceFunnel.id,
    published_at: null,
    created_at: ts,
    updated_at: ts,
  };
  await localRepositories.funnels.upsert(newFunnel);

  // First pass: map old page IDs -> new page IDs
  const pageIdMap = new Map<string, string>();
  for (const entry of sourcePages) {
    pageIdMap.set(entry.page.id, generateId());
  }

  // Second pass: save independent cloned pages
  let needsCalendarConnection = false;
  const createdPages: FunnelPage[] = [];
  for (let i = 0; i < sourcePages.length; i += 1) {
    const entry = sourcePages[i];
    const clonedDoc = clonePageDocumentForInsert(entry.document, entry.settings);
    const remapped = remapClonedDocumentReferences(clonedDoc, formIdMap, popupIdMap);
    remapSpecificPageLinks(remapped.document, pageIdMap);
    if (remapped.hasUnconnectedCalendar) needsCalendarConnection = true;

    const newPage: FunnelPage = {
      id: pageIdMap.get(entry.page.id) ?? generateId(),
      organization_id: params.targetOrganizationId,
      funnel_id: newFunnel.id,
      name: entry.page.name,
      page_type: entry.page.page_type,
      position: i,
      slug: entry.page.slug,
      status: 'draft',
      locale: entry.page.locale,
      settings: (remapped.document.settings ?? entry.settings) as unknown as JsonObject,
      draft_content: remapped.document as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      published_snapshot_id: null,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.funnelPages.upsert(newPage);
    createdPages.push(newPage);
  }

  // Increment import_count on the share record
  await localRepositories.funnelShares.upsert({
    ...share,
    import_count: share.import_count + 1,
    updated_at: nowUtc(),
  });

  return {
    ok: true,
    funnel: newFunnel,
    pages: createdPages,
    checklist: {
      copiedFormsCount,
      copiedPopupsCount,
      needsCalendarConnection,
    },
  };
}
