'use client';

import type {
  Funnel,
  FunnelPage,
  JsonObject,
  LibraryCategory,
  LibraryResource,
  LibraryResourceType,
  PlanEntitlement,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  type PageDocument,
  type PageSettings,
  type SectionNode,
} from '@/domain/builder/schema';
import {
  clonePageDocumentForInsert,
  cloneSectionBlockForInsert,
  parseFunnelTemplateContent,
  sanitizeSettingsForLibrary,
  slugifyResourceName,
  type PopupSettings,
} from '@/domain/builder/library';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { ensureSystemLibrarySeeded } from '@/repositories/library-seed';

export interface LibrarySnapshot {
  resources: LibraryResource[];
  categories: LibraryCategory[];
  favoriteIds: Set<string>;
}

/**
 * Carga todos los recursos visibles (sistema filtrados por idioma + todos los
 * personales de la organización), categorías configurables y favoritos del usuario.
 */
export async function loadLibrarySnapshot(
  organizationId: string,
  userId: string,
  locale: 'es' | 'en',
): Promise<LibrarySnapshot> {
  await ensureSystemLibrarySeeded();
  const [rawResources, categories, favorites] = await Promise.all([
    localRepositories.libraryResources.listAvailable(organizationId),
    localRepositories.libraryCategories.listAvailable(organizationId),
    localRepositories.libraryFavorites.listByUser(organizationId, userId),
  ]);

  const resources = rawResources
    .filter((item) => {
      if (item.is_system) return item.locale === locale;
      return item.organization_id === organizationId;
    })
    .sort((a, b) => {
      if (a.is_system !== b.is_system) return a.is_system ? 1 : -1;
      return b.updated_at.localeCompare(a.updated_at);
    });

  return {
    resources,
    categories,
    favoriteIds: new Set(favorites.map((f) => f.resource_id)),
  };
}

export async function toggleFavoriteReference(
  organizationId: string,
  userId: string,
  resourceId: string,
): Promise<boolean> {
  return localRepositories.libraryFavorites.toggle(organizationId, userId, resourceId);
}

/**
 * Guarda la página actual como plantilla personal en `library_resources`.
 * Nunca incluye datos operativos (contactos, citas, ventas, estadísticas).
 */
export async function savePageAsPersonalTemplate(params: {
  organizationId: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  locale: 'es' | 'en';
  document: PageDocument;
  settings: PageSettings;
}): Promise<LibraryResource> {
  const ts = nowUtc();
  const cleanDoc = clonePageDocumentForInsert(
    params.document,
    sanitizeSettingsForLibrary(params.settings, params.name),
  );
  const resource: LibraryResource = {
    id: generateId(),
    organization_id: params.organizationId,
    resource_type: 'template',
    name: params.name.trim(),
    description: params.description?.trim() || null,
    category_id: params.categoryId ?? null,
    locale: params.locale,
    translation_group_id: null,
    content: cleanDoc as unknown as JsonObject,
    schema_version: CURRENT_SCHEMA_VERSION,
    popup_settings: null,
    thumbnail_path: null,
    is_system: false,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.libraryResources.upsert(resource);
}

/**
 * Guarda una sección del lienzo como bloque reutilizable personal en `library_resources`.
 */
export async function saveSectionAsPersonalBlock(params: {
  organizationId: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  locale: 'es' | 'en';
  section: SectionNode;
}): Promise<LibraryResource> {
  const ts = nowUtc();
  const cleanSection = cloneSectionBlockForInsert(params.section);
  const resource: LibraryResource = {
    id: generateId(),
    organization_id: params.organizationId,
    resource_type: 'block',
    name: params.name.trim(),
    description: params.description?.trim() || null,
    category_id: params.categoryId ?? null,
    locale: params.locale,
    translation_group_id: null,
    content: cleanSection as unknown as JsonObject,
    schema_version: CURRENT_SCHEMA_VERSION,
    popup_settings: null,
    thumbnail_path: null,
    is_system: false,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.libraryResources.upsert(resource);
}

export async function savePersonalPopup(params: {
  existing?: LibraryResource | null;
  organizationId: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  locale: 'es' | 'en';
  document: PageDocument;
  popupSettings: PopupSettings;
}): Promise<LibraryResource> {
  const ts = nowUtc();
  const isUpdatePersonal =
    params.existing &&
    !params.existing.is_system &&
    params.existing.organization_id === params.organizationId;

  const cleanDoc = clonePageDocumentForInsert(params.document);
  const resource: LibraryResource = {
    id: isUpdatePersonal ? params.existing!.id : generateId(),
    organization_id: params.organizationId,
    resource_type: 'popup',
    name: params.name.trim(),
    description: params.description?.trim() || null,
    category_id: params.categoryId ?? null,
    locale: params.locale,
    translation_group_id: null,
    content: cleanDoc as unknown as JsonObject,
    schema_version: CURRENT_SCHEMA_VERSION,
    popup_settings: params.popupSettings as unknown as JsonObject,
    thumbnail_path: null,
    is_system: false,
    created_at: isUpdatePersonal ? params.existing!.created_at : ts,
    updated_at: ts,
  };
  return localRepositories.libraryResources.upsert(resource);
}

export async function updatePersonalResourceMeta(params: {
  organizationId: string;
  resource: LibraryResource;
  name: string;
  description?: string;
  categoryId?: string | null;
}): Promise<LibraryResource | null> {
  if (params.resource.is_system || params.resource.organization_id !== params.organizationId) {
    return null;
  }
  const updated: LibraryResource = {
    ...params.resource,
    name: params.name.trim() || params.resource.name,
    description: params.description?.trim() || null,
    category_id: params.categoryId !== undefined ? params.categoryId : params.resource.category_id,
    updated_at: nowUtc(),
  };
  return localRepositories.libraryResources.upsert(updated);
}

export async function duplicateResourceAsPersonal(params: {
  organizationId: string;
  source: LibraryResource;
  nameSuffix: string;
  locale: 'es' | 'en';
}): Promise<LibraryResource> {
  const ts = nowUtc();
  const clonedContent = JSON.parse(JSON.stringify(params.source.content)) as JsonObject;
  const clonedPopupSettings = params.source.popup_settings
    ? (JSON.parse(JSON.stringify(params.source.popup_settings)) as JsonObject)
    : null;
  const copy: LibraryResource = {
    id: generateId(),
    organization_id: params.organizationId,
    resource_type: params.source.resource_type,
    name: `${params.source.name} (${params.nameSuffix})`,
    description: params.source.description,
    category_id: params.source.category_id,
    locale: params.locale,
    translation_group_id: null,
    content: clonedContent,
    schema_version: params.source.schema_version,
    popup_settings: clonedPopupSettings,
    thumbnail_path: null,
    is_system: false,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.libraryResources.upsert(copy);
}

export async function deletePersonalLibraryResource(
  organizationId: string,
  resourceId: string,
): Promise<void> {
  return localRepositories.libraryResources.deletePersonal(organizationId, resourceId);
}

export async function createPersonalLibraryCategory(params: {
  organizationId: string;
  resourceType: LibraryResourceType;
  name: string;
  currentCount: number;
}): Promise<LibraryCategory> {
  const ts = nowUtc();
  const category: LibraryCategory = {
    id: generateId(),
    organization_id: params.organizationId,
    resource_type: params.resourceType,
    name: params.name.trim(),
    position: params.currentCount + 1,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.libraryCategories.upsert(category);
}

export async function deletePersonalLibraryCategory(
  organizationId: string,
  categoryId: string,
): Promise<void> {
  return localRepositories.libraryCategories.deletePersonal(organizationId, categoryId);
}

export interface CreateFunnelFromTemplateResult {
  ok: boolean;
  error?: 'funnel_limit' | 'page_limit' | 'no_pages' | 'invalid_name';
  limitInfo?: { used: number; limit: number; requested: number };
  funnel?: Funnel;
  pages?: FunnelPage[];
}

/**
 * Crea un embudo y las páginas elegidas por el usuario a partir de una plantilla
 * `funnel_template`, siempre clonando el JSON como copia independiente y validando
 * los límites reales de `plan_entitlements` (max_funnels / max_pages).
 */
export async function createFunnelFromTemplate(params: {
  organizationId: string;
  name: string;
  locale: 'es' | 'en';
  templateResource: LibraryResource;
  selectedPageKeys: string[];
  entitlements: PlanEntitlement[];
}): Promise<CreateFunnelFromTemplateResult> {
  const trimmedName = params.name.trim();
  if (!trimmedName) return { ok: false, error: 'invalid_name' };

  const entries = parseFunnelTemplateContent(params.templateResource).filter((entry) =>
    params.selectedPageKeys.includes(entry.key),
  );
  if (entries.length === 0) return { ok: false, error: 'no_pages' };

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
      error: 'funnel_limit',
      limitInfo: {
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
    if (existingPages.length + entries.length > pageLimit.limit) {
      return {
        ok: false,
        error: 'page_limit',
        limitInfo: {
          used: existingPages.length,
          limit: pageLimit.limit,
          requested: entries.length,
        },
      };
    }
  }

  // Ensure unique funnel slug inside organization
  const baseSlug = slugifyResourceName(trimmedName);
  const existingSlugs = new Set(existingFunnels.map((f) => f.slug));
  let funnelSlug = baseSlug;
  let counter = 2;
  while (existingSlugs.has(funnelSlug)) {
    funnelSlug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  const ts = nowUtc();
  const funnel: Funnel = {
    id: generateId(),
    organization_id: params.organizationId,
    name: trimmedName,
    slug: funnelSlug,
    status: 'draft',
    description: params.templateResource.description,
    locale: params.locale,
    custom_domain_id: null,
    source_resource_id: params.templateResource.id,
    cloned_from_funnel_id: null,
    published_at: null,
    created_at: ts,
    updated_at: ts,
  };
  await localRepositories.funnels.upsert(funnel);

  const createdPages: FunnelPage[] = [];
  const usedPageSlugs = new Set<string>();
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    let pageSlug = slugifyResourceName(entry.slug || entry.name);
    let pCounter = 2;
    while (usedPageSlugs.has(pageSlug)) {
      pageSlug = `${slugifyResourceName(entry.slug || entry.name)}-${pCounter}`;
      pCounter += 1;
    }
    usedPageSlugs.add(pageSlug);

    const clonedDoc = clonePageDocumentForInsert(entry.content, entry.settings);
    const page: FunnelPage = {
      id: generateId(),
      organization_id: params.organizationId,
      funnel_id: funnel.id,
      name: entry.name,
      page_type: entry.page_type,
      slug: pageSlug,
      position: i,
      status: 'draft',
      locale: params.locale,
      draft_content: clonedDoc as unknown as JsonObject,
      settings: (clonedDoc.settings ?? entry.settings) as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      published_snapshot_id: null,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.funnelPages.upsert(page);
    createdPages.push(page);
  }

  return { ok: true, funnel, pages: createdPages };
}
