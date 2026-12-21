'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppWindow,
  Blocks,
  Copy,
  Eye,
  FileText,
  Layers,
  Pencil,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { LibraryCategory, LibraryResource, LibraryResourceType } from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultPageSettings,
  type PageDocument,
} from '@/domain/builder/schema';
import {
  extractBlockSection,
  extractPageDocumentFromResource,
  parseFunnelTemplateContent,
} from '@/domain/builder/library';
import {
  createPersonalLibraryCategory,
  deletePersonalLibraryCategory,
  deletePersonalLibraryResource,
  duplicateResourceAsPersonal,
  loadLibrarySnapshot,
  toggleFavoriteReference,
  updatePersonalResourceMeta,
  type LibrarySnapshot,
} from '@/services/library';
import type { BuilderReferences } from '@/services/builder';
import { PageRenderer } from '@/renderer/page-renderer';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PopupRuntimeModal } from './popup-runtime-modal';
import { PopupEditorModal } from './popup-editor-modal';
import { SaveLibraryResourceModal } from './save-library-resource-modal';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

export type LibraryTabKey = 'templates' | 'blocks' | 'popups' | 'favorites';

interface LibraryBrowserProps {
  mode: 'modal' | 'standalone';
  organizationId: string;
  userId: string;
  locale: 'es' | 'en';
  refs: BuilderReferences;
  initialTab?: LibraryTabKey;
  onInsertTemplate?: (resource: LibraryResource) => void;
  onInsertBlock?: (resource: LibraryResource) => void;
  onSaveCurrentPage?: () => void;
  onOpenNewFunnel?: () => void;
  onLibraryChanged?: () => Promise<void> | void;
  onClose?: () => void;
}

const TAB_TO_RESOURCE_TYPE: Record<Exclude<LibraryTabKey, 'favorites'>, LibraryResourceType> = {
  templates: 'template',
  blocks: 'block',
  popups: 'popup',
};

function MiniPageThumbnail({
  resource,
  locale,
  refs,
}: {
  resource: LibraryResource;
  locale: 'es' | 'en';
  refs: BuilderReferences;
}) {
  const doc = useMemo<PageDocument | null>(() => {
    if (resource.resource_type === 'template' || resource.resource_type === 'popup') {
      return extractPageDocumentFromResource(resource);
    }
    if (resource.resource_type === 'block') {
      const section = extractBlockSection(resource);
      if (!section) return null;
      return {
        schema_version: CURRENT_SCHEMA_VERSION,
        settings: createDefaultPageSettings(resource.name),
        sections: [section],
      };
    }
    if (resource.resource_type === 'funnel_template') {
      const pages = parseFunnelTemplateContent(resource);
      return pages[0]?.content ?? null;
    }
    return null;
  }, [resource]);

  if (!doc || doc.sections.length === 0) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-[#F3F3F3] text-[#5D5D5D] text-[11px]">
        <Layers className="h-5 w-5 opacity-50" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-white pointer-events-none select-none"
      style={{ colorScheme: 'light' }}
      aria-hidden="true"
    >
      <div
        style={{
          width: '960px',
          transform: 'scale(0.28)',
          transformOrigin: 'top left',
        }}
      >
        <PageRenderer
          document={doc}
          settings={doc.settings ?? createDefaultPageSettings(resource.name)}
          device="desktop"
          locale={locale}
          refs={refs}
        />
      </div>
    </div>
  );
}

export function LibraryBrowser({
  mode,
  organizationId,
  userId,
  locale,
  refs,
  initialTab = 'templates',
  onInsertTemplate,
  onInsertBlock,
  onSaveCurrentPage,
  onOpenNewFunnel,
  onLibraryChanged,
  onClose,
}: LibraryBrowserProps) {
  const { t, pushToast } = useApp();
  const [snapshot, setSnapshot] = useState<LibrarySnapshot>({
    resources: [],
    categories: [],
    favoriteIds: new Set(),
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<LibraryTabKey>(initialTab);
  const [originFilter, setOriginFilter] = useState<'all' | 'system' | 'personal'>('all');
  const [categoryId, setCategoryId] = useState<string>('');
  const [search, setSearch] = useState('');

  // Preview, confirm, edit, pop-up editor states
  const [previewResource, setPreviewResource] = useState<LibraryResource | null>(null);
  const [pendingReplaceTemplate, setPendingReplaceTemplate] = useState<LibraryResource | null>(null);
  const [pendingDeleteResource, setPendingDeleteResource] = useState<LibraryResource | null>(null);
  const [editingMeta, setEditingMeta] = useState<LibraryResource | null>(null);
  const [popupEditorOpen, setPopupEditorOpen] = useState(false);
  const [editingPopup, setEditingPopup] = useState<LibraryResource | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const refresh = useCallback(async () => {
    const next = await loadLibrarySnapshot(organizationId, userId, locale);
    setSnapshot(next);
    setLoading(false);
  }, [organizationId, userId, locale]);

  useEffect(() => {
    let active = true;
    loadLibrarySnapshot(organizationId, userId, locale)
      .then((next) => {
        if (!active) return;
        setSnapshot(next);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, userId, locale]);

  useEffect(() => {
    if (mode !== 'modal' || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !previewResource &&
        !pendingReplaceTemplate &&
        !pendingDeleteResource &&
        !editingMeta &&
        !popupEditorOpen
      ) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClose, previewResource, pendingReplaceTemplate, pendingDeleteResource, editingMeta, popupEditorOpen]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, LibraryCategory>();
    for (const c of snapshot.categories) map.set(c.id, c);
    return map;
  }, [snapshot.categories]);

  const visibleCategories = useMemo(() => {
    if (activeTab === 'favorites') return [];
    const targetType = TAB_TO_RESOURCE_TYPE[activeTab];
    return snapshot.categories.filter((c) => c.resource_type === targetType);
  }, [snapshot.categories, activeTab]);

  const popupCategories = useMemo(
    () => snapshot.categories.filter((c) => c.resource_type === 'popup'),
    [snapshot.categories],
  );

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.resources.filter((res) => {
      if (activeTab === 'favorites') {
        if (!snapshot.favoriteIds.has(res.id)) return false;
      } else if (activeTab === 'templates') {
        if (res.resource_type !== 'template') return false;
      } else if (activeTab === 'blocks') {
        if (res.resource_type !== 'block') return false;
      } else if (activeTab === 'popups') {
        if (res.resource_type !== 'popup') return false;
      }
      if (originFilter === 'system' && !res.is_system) return false;
      if (originFilter === 'personal' && res.is_system) return false;
      if (categoryId && res.category_id !== categoryId) return false;
      if (q) {
        const nameMatch = res.name.toLowerCase().includes(q);
        const descMatch = (res.description ?? '').toLowerCase().includes(q);
        if (!nameMatch && !descMatch) return false;
      }
      return true;
    });
  }, [snapshot, activeTab, originFilter, categoryId, search]);

  const counts = useMemo(() => {
    let templates = 0;
    let blocks = 0;
    let popups = 0;
    let favorites = 0;
    for (const res of snapshot.resources) {
      if (res.resource_type === 'template') templates += 1;
      else if (res.resource_type === 'block') blocks += 1;
      else if (res.resource_type === 'popup') popups += 1;
      if (snapshot.favoriteIds.has(res.id)) favorites += 1;
    }
    return { templates, blocks, popups, favorites };
  }, [snapshot]);

  const handleToggleFavorite = async (resourceId: string) => {
    const added = await toggleFavoriteReference(organizationId, userId, resourceId);
    setSnapshot((prev) => {
      const nextFavs = new Set(prev.favoriteIds);
      if (added) nextFavs.add(resourceId);
      else nextFavs.delete(resourceId);
      return { ...prev, favoriteIds: nextFavs };
    });
    pushToast(
      added ? t.builder.b3.favoriteAddedToast : t.builder.b3.favoriteRemovedToast,
      'neutral',
    );
  };

  const handleDuplicate = async (resource: LibraryResource) => {
    await duplicateResourceAsPersonal({
      organizationId,
      source: resource,
      nameSuffix: t.builder.b3.copySuffix,
      locale,
    });
    pushToast(t.builder.b3.resourceDuplicatedToast, 'success');
    await refresh();
    await onLibraryChanged?.();
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteResource) return;
    await deletePersonalLibraryResource(organizationId, pendingDeleteResource.id);
    setPendingDeleteResource(null);
    pushToast(t.builder.b3.resourceDeletedToast, 'neutral');
    await refresh();
    await onLibraryChanged?.();
  };

  const handleSaveMeta = async (values: {
    name: string;
    description: string;
    categoryId: string | null;
  }) => {
    if (!editingMeta) return;
    await updatePersonalResourceMeta({
      organizationId,
      resource: editingMeta,
      name: values.name,
      description: values.description,
      categoryId: values.categoryId,
    });
    setEditingMeta(null);
    pushToast(t.builder.b3.resourceUpdatedToast, 'success');
    await refresh();
    await onLibraryChanged?.();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    await createPersonalLibraryCategory({
      organizationId,
      resourceType: 'popup',
      name: trimmed,
      currentCount: popupCategories.length,
    });
    setNewCategoryName('');
    pushToast(t.builder.b3.categoryCreatedToast, 'success');
    await refresh();
  };

  const handleDeleteCategory = async (id: string) => {
    await deletePersonalLibraryCategory(organizationId, id);
    pushToast(t.builder.b3.categoryDeletedToast, 'neutral');
    await refresh();
  };

  const previewDoc = useMemo<PageDocument | null>(() => {
    if (!previewResource || previewResource.resource_type === 'popup') return null;
    if (previewResource.resource_type === 'template') {
      return extractPageDocumentFromResource(previewResource);
    }
    if (previewResource.resource_type === 'block') {
      const section = extractBlockSection(previewResource);
      if (!section) return null;
      return {
        schema_version: CURRENT_SCHEMA_VERSION,
        settings: createDefaultPageSettings(previewResource.name),
        sections: [section],
      };
    }
    return null;
  }, [previewResource]);

  const navItems: Array<{ key: LibraryTabKey; label: string; icon: React.ReactNode; count: number }> = [
    { key: 'templates', label: t.builder.b3.tabs.templates, icon: <FileText className="h-4 w-4" strokeWidth={1.5} />, count: counts.templates },
    { key: 'blocks', label: t.builder.b3.tabs.blocks, icon: <Blocks className="h-4 w-4" strokeWidth={1.5} />, count: counts.blocks },
    { key: 'popups', label: t.builder.b3.tabs.popups, icon: <AppWindow className="h-4 w-4" strokeWidth={1.5} />, count: counts.popups },
    { key: 'favorites', label: t.builder.b3.tabs.favorites, icon: <Star className="h-4 w-4" strokeWidth={1.5} />, count: counts.favorites },
  ];

  const shellContent = (
    <div
      className={cn(
        'flex flex-col overflow-hidden bg-surface-elevated',
        mode === 'modal'
          ? 'w-full max-w-6xl h-[86vh] rounded-[var(--radius-panel)] surface-elevated-panel shadow-2xl'
          : 'rounded-[var(--radius-card)] surface-ring min-h-[calc(100vh-140px)]',
      )}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[18px] font-semibold text-text-primary leading-tight">
              {t.builder.b3.modalTitle}
            </h2>
            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
              {t.builder.b3.badge}
            </span>
          </div>
          <p className="text-[12px] text-text-secondary">
            {mode === 'modal'
              ? t.builder.b3.modalSubtitle
              : t.builder.b3.standaloneSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenNewFunnel && (
            <Button variant="secondary" size="sm" onClick={onOpenNewFunnel}>
              <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b3.newFunnelButton}</span>
            </Button>
          )}
          {onSaveCurrentPage && activeTab === 'templates' && (
            <Button variant="secondary" size="sm" onClick={onSaveCurrentPage}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.builder.b3.savePageAsTemplate}</span>
            </Button>
          )}
          {activeTab === 'popups' && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCategoryManagerOpen((prev) => !prev)}
              >
                <Tag className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t.builder.b3.manageCategories}</span>
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditingPopup(null);
                  setPopupEditorOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{t.builder.b3.createPopup}</span>
              </Button>
            </>
          )}
          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              className="h-8 w-8 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {/* Body: Left Sidebar + Right Grid */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Library Sidebar */}
        <aside className="md:w-[220px] shrink-0 border-b md:border-b-0 md:border-r border-border-subtle bg-surface-header p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveTab(item.key);
                setCategoryId('');
              }}
              className={cn(
                'flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-control)] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer',
                activeTab === item.key
                  ? 'bg-surface-elevated text-text-primary shadow-sm'
                  : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
              )}
            >
              <span className="inline-flex items-center gap-2">
                {item.icon}
                <span>{item.label}</span>
              </span>
              <span className="text-[11px] font-semibold text-text-muted tabular-nums">
                {item.count}
              </span>
            </button>
          ))}

          {mode === 'standalone' && (
            <div className="hidden md:flex mt-auto pt-3 border-t border-border-subtle flex-col gap-2 text-[11px] text-text-muted leading-relaxed">
              <p>{t.builder.b3.standalone.templatesNote}</p>
              <p>{t.builder.b3.standalone.openBuilderHint}</p>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Filters Bar */}
          <div className="px-4 py-3 border-b border-border-subtle flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search
                className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.builder.b3.searchPlaceholder}
                className="w-full h-8 pl-8 pr-7 rounded-[6px] border border-border-subtle bg-surface-card text-[12px] text-text-primary focus:outline-none focus:border-border-strong"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label={t.common.clear}
                  className="h-5 w-5 absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded text-text-muted hover:text-text-primary cursor-pointer"
                >
                  <X className="h-3 w-3" strokeWidth={1.75} />
                </button>
              )}
            </div>

            <div className="inline-flex items-center rounded-[6px] bg-surface-inset p-0.5">
              {(['all', 'system', 'personal'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setOriginFilter(filter)}
                  className={cn(
                    'h-7 px-2.5 rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer',
                    originFilter === filter
                      ? 'bg-surface-elevated text-text-primary shadow-sm'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {t.builder.b3.originFilter[filter]}
                </button>
              ))}
            </div>

            {visibleCategories.length > 0 && (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2.5 text-[12px] text-text-primary"
              >
                <option value="">{t.builder.b3.allCategories}</option>
                {visibleCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Configurable Pop-up Categories Drawer */}
          {activeTab === 'popups' && categoryManagerOpen && (
            <div className="px-4 py-3 border-b border-border-subtle bg-surface-panel flex flex-col gap-2.5 shrink-0">
              <span className="text-[12px] font-semibold text-text-primary">
                {t.builder.b3.manageCategories}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {popupCategories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[12px] text-text-primary"
                  >
                    <span>{cat.name}</span>
                    {cat.organization_id !== null && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCategory(cat.id)}
                        aria-label={t.builder.b3.deleteResource}
                        className="text-text-muted hover:text-danger cursor-pointer"
                      >
                        <X className="h-3 w-3" strokeWidth={1.75} />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form onSubmit={(e) => void handleAddCategory(e)} className="flex items-center gap-2 max-w-sm">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder={t.builder.b3.newCategoryPlaceholder}
                  className="flex-1 h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2.5 text-[12px] text-text-primary"
                />
                <Button type="submit" size="sm" variant="secondary">
                  {t.builder.b3.addCategory}
                </Button>
              </form>
            </div>
          )}

          {activeTab === 'favorites' && (
            <div className="px-4 py-2 border-b border-border-subtle bg-surface-panel text-[11px] text-text-muted shrink-0">
              {t.builder.b3.favoritesHint}
            </div>
          )}

          {/* Resource Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-56 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
                ))}
              </div>
            ) : filteredResources.length === 0 ? (
              <div className="h-56 flex flex-col items-center justify-center gap-2 text-center px-4">
                <Layers className="h-8 w-8 text-text-muted opacity-50" strokeWidth={1.5} />
                <p className="text-[13px] text-text-secondary max-w-sm">
                  {activeTab === 'favorites'
                    ? t.builder.b3.favoritesEmpty
                    : t.builder.b3.emptyState}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredResources.map((res) => {
                  const isFav = snapshot.favoriteIds.has(res.id);
                  const category = res.category_id ? categoryMap.get(res.category_id) : null;
                  return (
                    <article
                      key={res.id}
                      className="group rounded-[var(--radius-card)] border border-border-subtle bg-surface-card overflow-hidden flex flex-col hover:border-border-strong transition-colors"
                    >
                      <div className="relative h-36 border-b border-border-subtle bg-[#F3F3F3] overflow-hidden">
                        <MiniPageThumbnail resource={res} locale={locale} refs={refs} />
                        <div className="absolute top-2 left-2 flex items-center gap-1">
                          <span
                            className={cn(
                              'rounded-[5px] px-1.5 py-0.5 text-[10px] font-semibold',
                              res.is_system
                                ? 'bg-[#181818]/85 text-white'
                                : 'bg-[var(--info-bg)] text-info',
                            )}
                          >
                            {res.is_system
                              ? t.builder.b3.systemBadge
                              : t.builder.b3.personalBadge}
                          </span>
                          {activeTab === 'favorites' && (
                            <span className="rounded-[5px] bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D0D0D] border border-black/10">
                              {res.resource_type === 'template'
                                ? t.builder.b3.tabs.templates
                                : res.resource_type === 'block'
                                  ? t.builder.b3.tabs.blocks
                                  : t.builder.b3.tabs.popups}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleToggleFavorite(res.id)}
                          aria-label={
                            isFav ? t.builder.b3.favoriteRemove : t.builder.b3.favoriteAdd
                          }
                          title={
                            isFav ? t.builder.b3.favoriteRemove : t.builder.b3.favoriteAdd
                          }
                          className={cn(
                            'absolute top-2 right-2 h-7 w-7 rounded-full inline-flex items-center justify-center bg-white/95 shadow-sm transition-colors cursor-pointer',
                            isFav ? 'text-[#923B0F]' : 'text-[#5D5D5D] hover:text-[#0D0D0D]',
                          )}
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                            fill={isFav ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>

                      <div className="p-3 flex-1 flex flex-col gap-2">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <h3 className="text-[13px] font-semibold text-text-primary truncate">
                            {res.name}
                          </h3>
                          {category && (
                            <span className="text-[11px] text-text-muted truncate">
                              {category.name}
                            </span>
                          )}
                          {res.description && (
                            <p className="text-[11px] text-text-secondary line-clamp-2 mt-0.5">
                              {res.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-auto pt-2 flex flex-wrap items-center gap-1.5">
                          {res.resource_type === 'template' && onInsertTemplate && (
                            <Button
                              size="sm"
                              onClick={() => setPendingReplaceTemplate(res)}
                            >
                              {t.builder.b3.insertTemplate}
                            </Button>
                          )}
                          {res.resource_type === 'block' && onInsertBlock && (
                            <Button
                              size="sm"
                              onClick={() => {
                                onInsertBlock(res);
                                pushToast(t.builder.b3.blockInsertedToast, 'success');
                              }}
                            >
                              {t.builder.b3.insertBlock}
                            </Button>
                          )}
                          {res.resource_type === 'popup' && (
                            <Button
                              size="sm"
                              onClick={() => {
                                if (res.is_system) {
                                  void handleDuplicate(res);
                                } else {
                                  setEditingPopup(res);
                                  setPopupEditorOpen(true);
                                }
                              }}
                            >
                              {res.is_system
                                ? t.builder.b3.duplicateToEdit
                                : t.builder.b3.editResource}
                            </Button>
                          )}

                          <button
                            type="button"
                            onClick={() => setPreviewResource(res)}
                            title={t.builder.b3.preview}
                            aria-label={t.builder.b3.preview}
                            className="h-8 w-8 rounded-[6px] border border-border-subtle inline-flex items-center justify-center text-text-secondary hover:bg-state-hover hover:text-text-primary cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>

                          {!res.is_system && res.resource_type !== 'popup' && (
                            <button
                              type="button"
                              onClick={() => setEditingMeta(res)}
                              title={t.builder.b3.editResource}
                              aria-label={t.builder.b3.editResource}
                              className="h-8 w-8 rounded-[6px] border border-border-subtle inline-flex items-center justify-center text-text-secondary hover:bg-state-hover hover:text-text-primary cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          )}

                          {res.resource_type !== 'popup' && (
                            <button
                              type="button"
                              onClick={() => void handleDuplicate(res)}
                              title={t.builder.b3.duplicateToEdit}
                              aria-label={t.builder.b3.duplicateToEdit}
                              className="h-8 w-8 rounded-[6px] border border-border-subtle inline-flex items-center justify-center text-text-secondary hover:bg-state-hover hover:text-text-primary cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          )}

                          {!res.is_system && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteResource(res)}
                              title={t.builder.b3.deleteResource}
                              aria-label={t.builder.b3.deleteResource}
                              className="h-8 w-8 rounded-[6px] border border-border-subtle inline-flex items-center justify-center text-text-secondary hover:bg-[var(--danger-bg)] hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {mode === 'modal' ? (
        <div
          className="fixed inset-0 z-[55] flex items-center justify-center p-3 sm:p-6 bg-black/45"
          role="dialog"
          aria-modal="true"
          aria-label={t.builder.b3.modalTitle}
          onClick={onClose}
        >
          {shellContent}
        </div>
      ) : (
        shellContent
      )}

      {/* Template / Block Full Preview */}
      {previewResource && previewResource.resource_type !== 'popup' && previewDoc && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewResource(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] rounded-[var(--radius-panel)] surface-elevated-panel overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-[15px] font-semibold text-text-primary truncate">
                {previewResource.name}
              </h3>
              <div className="flex items-center gap-2">
                {previewResource.resource_type === 'template' && onInsertTemplate && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const chosen = previewResource;
                      setPreviewResource(null);
                      setPendingReplaceTemplate(chosen);
                    }}
                  >
                    {t.builder.b3.insertTemplate}
                  </Button>
                )}
                {previewResource.resource_type === 'block' && onInsertBlock && (
                  <Button
                    size="sm"
                    onClick={() => {
                      onInsertBlock(previewResource);
                      setPreviewResource(null);
                      pushToast(t.builder.b3.blockInsertedToast, 'success');
                    }}
                  >
                    {t.builder.b3.insertBlock}
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => setPreviewResource(null)}>
                  {t.builder.b3.closePreview}
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-white" style={{ colorScheme: 'light' }}>
              <PageRenderer
                document={previewDoc}
                settings={previewDoc.settings ?? createDefaultPageSettings(previewResource.name)}
                device="desktop"
                locale={locale}
                refs={refs}
              />
            </div>
          </div>
        </div>
      )}

      {/* Pop-up Live Preview */}
      <PopupRuntimeModal
        open={Boolean(previewResource && previewResource.resource_type === 'popup')}
        locale={locale}
        resource={previewResource?.resource_type === 'popup' ? previewResource : null}
        refs={refs}
        onClose={() => setPreviewResource(null)}
      />

      {/* Explicit confirmation before replacing a page with a template (Anexo C §15 #14) */}
      <ConfirmDialog
        open={pendingReplaceTemplate !== null}
        title={t.builder.b3.confirmReplaceTitle}
        description={formatMessage(t.builder.b3.confirmReplaceBody, {
          name: pendingReplaceTemplate?.name ?? '',
        })}
        confirmLabel={t.builder.b3.confirmReplaceAction}
        cancelLabel={t.common.cancel}
        onConfirm={() => {
          if (pendingReplaceTemplate && onInsertTemplate) {
            onInsertTemplate(pendingReplaceTemplate);
            pushToast(t.builder.b3.templateInsertedToast, 'success');
          }
          setPendingReplaceTemplate(null);
        }}
        onCancel={() => setPendingReplaceTemplate(null)}
      />

      {/* Confirm delete personal resource */}
      <ConfirmDialog
        open={pendingDeleteResource !== null}
        title={t.builder.b3.confirmDeleteTitle}
        description={formatMessage(t.builder.b3.confirmDeleteBody, {
          name: pendingDeleteResource?.name ?? '',
        })}
        confirmLabel={t.builder.b3.confirmDeleteAction}
        cancelLabel={t.common.cancel}
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDeleteResource(null)}
      />

      {/* Edit personal template/block metadata */}
      <SaveLibraryResourceModal
        open={editingMeta !== null}
        mode="edit"
        initialName={editingMeta?.name ?? ''}
        initialDescription={editingMeta?.description ?? ''}
        initialCategoryId={editingMeta?.category_id ?? null}
        categories={
          editingMeta
            ? snapshot.categories.filter((c) => c.resource_type === editingMeta.resource_type)
            : []
        }
        onSave={handleSaveMeta}
        onCancel={() => setEditingMeta(null)}
      />

      {/* Reduced Pop-up Visual Editor */}
      <PopupEditorModal
        open={popupEditorOpen}
        organizationId={organizationId}
        locale={locale}
        existing={editingPopup}
        categories={popupCategories}
        refs={refs}
        onSaved={async () => {
          setPopupEditorOpen(false);
          setEditingPopup(null);
          await refresh();
          await onLibraryChanged?.();
        }}
        onClose={() => {
          setPopupEditorOpen(false);
          setEditingPopup(null);
        }}
      />
    </>
  );
}
