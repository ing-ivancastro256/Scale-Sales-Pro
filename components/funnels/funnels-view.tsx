'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ChevronDown,
  Copy,
  Filter,
  LayoutTemplate,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Funnel, FunnelPage, TrackingEvent } from '@/types/database';
import {
  computeFunnelMetrics,
  sortFunnelPages,
  type FunnelStatusFilter,
} from '@/domain/funnels';
import { evaluateNumericLimit } from '@/domain/entitlements';
import {
  createEmptyFunnel,
  createFunnelPage,
  deleteFunnelPageWithChildren,
  deleteFunnelWithChildren,
  duplicateFunnel,
  duplicateFunnelPage,
  moveFunnelPagePosition,
  persistFunnelPageOrder,
  publishAllFunnelPages,
  updateFunnelMetadata,
  updateFunnelPageMetadata,
} from '@/services/funnels';
import { BuilderWorkspace } from '@/components/builder/builder-workspace';
import { CreateFunnelModal } from '@/components/builder/create-funnel-modal';
import { ShareFunnelModal } from '@/components/builder/share-funnel-modal';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/app-providers';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';
import { FunnelDetailView } from './funnel-detail-view';
import { FunnelFormModal, type FunnelFormValues } from './funnel-form-modal';
import { PageFormModal, type PageFormValues } from './page-form-modal';

export interface FunnelsViewProps {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  trackingEvents: TrackingEvent[];
  initialPageId?: string | null;
  onDataChanged: () => Promise<void>;
  onGoToPlans?: () => void;
}

type ViewMode = 'list' | 'detail' | 'editor';

export function FunnelsView({
  funnels,
  funnelPages,
  trackingEvents,
  initialPageId,
  onDataChanged,
  onGoToPlans,
}: FunnelsViewProps) {
  const { session, locale, t, activeEntitlements, pushToast } = useApp();

  const initialTargetPage = initialPageId
    ? funnelPages.find((p) => p.id === initialPageId) ?? null
    : null;

  const [viewMode, setViewMode] = useState<ViewMode>(initialTargetPage ? 'editor' : 'list');
  const [selectedFunnelId, setSelectedFunnelId] = useState<string | null>(
    initialTargetPage?.funnel_id ?? null,
  );
  const [editorPageId, setEditorPageId] = useState<string | null>(
    initialTargetPage?.id ?? null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FunnelStatusFilter>('all');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef<HTMLDivElement | null>(null);

  // Modals state
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [funnelModalState, setFunnelModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    funnel: Funnel | null;
    error: string | null;
    showPlanLink: boolean;
  }>({ open: false, mode: 'create', funnel: null, error: null, showPlanLink: false });

  const [pageModalState, setPageModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    page: FunnelPage | null;
    error: string | null;
    showPlanLink: boolean;
  }>({ open: false, mode: 'create', page: null, error: null, showPlanLink: false });

  const [shareTargetFunnel, setShareTargetFunnel] = useState<Funnel | null>(null);
  const [pendingDeleteFunnel, setPendingDeleteFunnel] = useState<Funnel | null>(null);
  const [pendingDeletePage, setPendingDeletePage] = useState<FunnelPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [publishingAll, setPublishingAll] = useState(false);

  const organizationId = session?.organization.id ?? '';
  const actorUserId = session?.user.id ?? 'local';

  const funnelLimit = useMemo(
    () => evaluateNumericLimit(activeEntitlements, 'max_funnels', funnels.length),
    [activeEntitlements, funnels.length],
  );
  const pageLimit = useMemo(
    () => evaluateNumericLimit(activeEntitlements, 'max_pages', funnelPages.length),
    [activeEntitlements, funnelPages.length],
  );

  const selectedFunnel = useMemo(
    () => (selectedFunnelId ? funnels.find((f) => f.id === selectedFunnelId) ?? null : null),
    [funnels, selectedFunnelId],
  );

  const selectedFunnelPages = useMemo(
    () =>
      selectedFunnel
        ? sortFunnelPages(funnelPages.filter((p) => p.funnel_id === selectedFunnel.id))
        : [],
    [funnelPages, selectedFunnel],
  );

  const filteredFunnels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...funnels]
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .filter((f) => {
        if (statusFilter !== 'all' && f.status !== statusFilter) return false;
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          f.slug.toLowerCase().includes(q) ||
          (f.description ?? '').toLowerCase().includes(q)
        );
      });
  }, [funnels, searchQuery, statusFilter]);

  const formatUpdatedDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
      dateStyle: 'medium',
    }).format(d);
  };

  const handleOpenDetail = (funnelId: string) => {
    setSelectedFunnelId(funnelId);
    setViewMode('detail');
  };

  const handleOpenBuilder = (funnelId: string, pageId?: string) => {
    const pages = sortFunnelPages(funnelPages.filter((p) => p.funnel_id === funnelId));
    setSelectedFunnelId(funnelId);
    setEditorPageId(pageId ?? pages[0]?.id ?? null);
    setViewMode('editor');
  };

  const handleFunnelFormSubmit = async (values: FunnelFormValues) => {
    if (!organizationId) return;
    setBusy(true);
    try {
      if (funnelModalState.mode === 'create') {
        const res = await createEmptyFunnel({
          organizationId,
          name: values.name,
          slug: values.slug,
          description: values.description,
          locale,
          includeInitialPage: values.includeInitialPage,
          initialPageName: values.initialPageName,
          entitlements: activeEntitlements,
        });
        if (!res.ok) {
          if (res.error.code === 'funnel_limit') {
            setFunnelModalState((prev) => ({
              ...prev,
              error: formatMessage(t.funnels.toasts.limitFunnel, {
                used: res.error.code === 'funnel_limit' ? res.error.used : 0,
                limit: res.error.code === 'funnel_limit' ? res.error.limit : 0,
              }),
              showPlanLink: true,
            }));
          } else if (res.error.code === 'page_limit') {
            setFunnelModalState((prev) => ({
              ...prev,
              error: formatMessage(t.funnels.toasts.limitPage, {
                used: res.error.code === 'page_limit' ? res.error.used : 0,
                limit: res.error.code === 'page_limit' ? res.error.limit : 0,
              }),
              showPlanLink: true,
            }));
          }
          return;
        }
        await onDataChanged();
        setFunnelModalState({ open: false, mode: 'create', funnel: null, error: null, showPlanLink: false });
        setSelectedFunnelId(res.data.funnel.id);
        setViewMode('detail');
        pushToast(t.funnels.toasts.funnelCreated, 'success');
      } else if (funnelModalState.funnel) {
        const res = await updateFunnelMetadata(funnelModalState.funnel, funnels, {
          name: values.name,
          slug: values.slug,
          description: values.description,
          status: values.status,
        });
        if (!res.ok) return;
        await onDataChanged();
        setFunnelModalState({ open: false, mode: 'edit', funnel: null, error: null, showPlanLink: false });
        pushToast(t.funnels.toasts.funnelUpdated, 'success');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateFunnel = async (funnel: Funnel) => {
    if (!organizationId) return;
    setBusy(true);
    try {
      const res = await duplicateFunnel({
        funnel,
        organizationId,
        copySuffix: t.funnels.copySuffix,
        entitlements: activeEntitlements,
      });
      if (!res.ok) {
        if (res.error.code === 'funnel_limit') {
          pushToast(
            formatMessage(t.funnels.toasts.limitFunnel, {
              used: res.error.used,
              limit: res.error.limit,
            }),
            'danger',
          );
        } else if (res.error.code === 'page_limit') {
          pushToast(
            formatMessage(t.funnels.toasts.limitPage, {
              used: res.error.used,
              limit: res.error.limit,
            }),
            'danger',
          );
        }
        return;
      }
      await onDataChanged();
      pushToast(t.funnels.toasts.funnelDuplicated, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleArchive = async (funnel: Funnel) => {
    setBusy(true);
    try {
      const nextStatus: Funnel['status'] = funnel.status === 'archived' ? 'draft' : 'archived';
      await updateFunnelMetadata(funnel, funnels, { status: nextStatus });
      await onDataChanged();
      pushToast(
        nextStatus === 'archived'
          ? t.funnels.toasts.funnelArchived
          : t.funnels.toasts.funnelRestored,
        'success',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteFunnel = async () => {
    if (!pendingDeleteFunnel || !organizationId) return;
    setBusy(true);
    try {
      await deleteFunnelWithChildren(organizationId, pendingDeleteFunnel.id);
      if (selectedFunnelId === pendingDeleteFunnel.id) {
        setSelectedFunnelId(null);
        setEditorPageId(null);
        setViewMode('list');
      }
      setPendingDeleteFunnel(null);
      await onDataChanged();
      pushToast(t.funnels.toasts.funnelDeleted, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handlePageFormSubmit = async (values: PageFormValues) => {
    if (!selectedFunnel) return;
    setBusy(true);
    try {
      if (pageModalState.mode === 'create') {
        const res = await createFunnelPage({
          funnel: selectedFunnel,
          siblingPages: selectedFunnelPages,
          name: values.name,
          pageType: values.pageType,
          slug: values.slug,
          locale,
          entitlements: activeEntitlements,
        });
        if (!res.ok) {
          if (res.error.code === 'page_limit') {
            const { used, limit } = res.error;
            setPageModalState((prev) => ({
              ...prev,
              error: formatMessage(t.funnels.toasts.limitPage, {
                used,
                limit,
              }),
              showPlanLink: true,
            }));
          }
          return;
        }
        await onDataChanged();
        setPageModalState({ open: false, mode: 'create', page: null, error: null, showPlanLink: false });
        pushToast(t.funnels.toasts.pageCreated, 'success');
      } else if (pageModalState.page) {
        const res = await updateFunnelPageMetadata(
          pageModalState.page,
          selectedFunnelPages,
          values,
        );
        if (!res.ok) return;
        await onDataChanged();
        setPageModalState({ open: false, mode: 'edit', page: null, error: null, showPlanLink: false });
        pushToast(t.funnels.toasts.pageUpdated, 'success');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicatePage = async (page: FunnelPage) => {
    setBusy(true);
    try {
      const res = await duplicateFunnelPage({
        page,
        siblingPages: selectedFunnelPages,
        copySuffix: t.funnels.copySuffix,
        entitlements: activeEntitlements,
      });
      if (!res.ok && res.error.code === 'page_limit') {
        pushToast(
          formatMessage(t.funnels.toasts.limitPage, {
            used: res.error.used,
            limit: res.error.limit,
          }),
          'danger',
        );
        return;
      }
      await onDataChanged();
      pushToast(t.funnels.toasts.pageDuplicated, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeletePage = async () => {
    if (!pendingDeletePage || !organizationId) return;
    setBusy(true);
    try {
      await deleteFunnelPageWithChildren(
        organizationId,
        pendingDeletePage.id,
        selectedFunnelPages,
      );
      if (editorPageId === pendingDeletePage.id) {
        setEditorPageId(null);
      }
      setPendingDeletePage(null);
      await onDataChanged();
      pushToast(t.funnels.toasts.pageDeleted, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleMovePage = async (pageId: string, direction: 'up' | 'down') => {
    setBusy(true);
    try {
      await moveFunnelPagePosition(selectedFunnelPages, pageId, direction);
      await onDataChanged();
      pushToast(t.funnels.toasts.pagesReordered, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleReorderPages = async (ordered: FunnelPage[]) => {
    setBusy(true);
    try {
      await persistFunnelPageOrder(ordered);
      await onDataChanged();
      pushToast(t.funnels.toasts.pagesReordered, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishAll = async () => {
    if (!selectedFunnel || selectedFunnelPages.length === 0) return;
    setPublishingAll(true);
    try {
      const res = await publishAllFunnelPages({
        funnel: selectedFunnel,
        pages: selectedFunnelPages,
        userId: actorUserId,
      });
      await onDataChanged();
      pushToast(
        formatMessage(t.funnels.toasts.allPublished, { count: res.publishedCount }),
        'success',
      );
    } finally {
      setPublishingAll(false);
    }
  };

  // === EDITOR SUBVIEW (Full B2–B4 BuilderWorkspace scoped cleanly to the selected funnel) ===
  if (viewMode === 'editor' && selectedFunnel && selectedFunnelPages.length > 0) {
    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setViewMode('detail')}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary hover:text-text-primary shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{t.funnels.editorHeader.backToDetail}</span>
            </button>
            <span className="h-4 w-px bg-border-subtle shrink-0" aria-hidden="true" />
            <span className="text-[13px] font-semibold text-text-primary truncate max-w-[200px]">
              {selectedFunnel.name}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-text-muted hidden sm:inline">
              {t.funnels.editorHeader.quickSwitch}
            </span>
            {selectedFunnelPages.map((p, idx) => {
              const active = (editorPageId ?? selectedFunnelPages[0]?.id) === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEditorPageId(p.id)}
                  className={cn(
                    'h-7 px-2.5 rounded-[var(--radius-pill)] text-[11px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1',
                    active
                      ? 'bg-[#181818] text-white dark:bg-[#EDEDED] dark:text-[#0D0D0D]'
                      : 'bg-surface-inset text-text-secondary hover:text-text-primary',
                  )}
                >
                  <span className="tabular-nums opacity-75">{idx + 1}.</span>
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <BuilderWorkspace
          key={`${selectedFunnel.id}:${editorPageId ?? selectedFunnelPages[0]?.id ?? 'none'}`}
          funnels={[selectedFunnel]}
          funnelPages={selectedFunnelPages}
          initialSelectedPageId={editorPageId ?? selectedFunnelPages[0]?.id ?? null}
          onDataChanged={onDataChanged}
          onGoToPlans={onGoToPlans}
        />
      </div>
    );
  }

  // === DETAIL SUBVIEW ===
  if (viewMode === 'detail' && selectedFunnel) {
    return (
      <>
        <FunnelDetailView
          funnel={selectedFunnel}
          pages={selectedFunnelPages}
          trackingEvents={trackingEvents}
          busy={busy}
          publishingAll={publishingAll}
          onBack={() => setViewMode('list')}
          onEditFunnel={() =>
            setFunnelModalState({
              open: true,
              mode: 'edit',
              funnel: selectedFunnel,
              error: null,
              showPlanLink: false,
            })
          }
          onPublishAll={() => void handlePublishAll()}
          onShareFunnel={() => setShareTargetFunnel(selectedFunnel)}
          onDuplicateFunnel={() => void handleDuplicateFunnel(selectedFunnel)}
          onDeleteFunnel={() => setPendingDeleteFunnel(selectedFunnel)}
          onAddPage={() =>
            setPageModalState({
              open: true,
              mode: 'create',
              page: null,
              error: null,
              showPlanLink: false,
            })
          }
          onOpenBuilder={(pageId) => handleOpenBuilder(selectedFunnel.id, pageId)}
          onEditPageMeta={(page) =>
            setPageModalState({
              open: true,
              mode: 'edit',
              page,
              error: null,
              showPlanLink: false,
            })
          }
          onMovePage={(pageId, dir) => void handleMovePage(pageId, dir)}
          onReorderPages={(ordered) => void handleReorderPages(ordered)}
          onDuplicatePage={(page) => void handleDuplicatePage(page)}
          onDeletePage={(page) => setPendingDeletePage(page)}
        />

        <FunnelFormModal
          open={funnelModalState.open}
          mode={funnelModalState.mode}
          funnel={funnelModalState.funnel}
          saving={busy}
          errorMsg={funnelModalState.error}
          showPlanLink={funnelModalState.showPlanLink}
          onGoToPlans={onGoToPlans}
          onSubmit={handleFunnelFormSubmit}
          onCancel={() =>
            setFunnelModalState((prev) => ({ ...prev, open: false, error: null }))
          }
        />

        <PageFormModal
          open={pageModalState.open}
          mode={pageModalState.mode}
          funnelSlug={selectedFunnel.slug}
          page={pageModalState.page}
          saving={busy}
          errorMsg={pageModalState.error}
          showPlanLink={pageModalState.showPlanLink}
          onGoToPlans={onGoToPlans}
          onSubmit={handlePageFormSubmit}
          onCancel={() =>
            setPageModalState((prev) => ({ ...prev, open: false, error: null }))
          }
        />

        {shareTargetFunnel && (
          <ShareFunnelModal
            open={true}
            organizationId={organizationId}
            funnelId={shareTargetFunnel.id}
            funnelName={shareTargetFunnel.name}
            onClose={() => setShareTargetFunnel(null)}
          />
        )}

        <ConfirmDialog
          open={pendingDeleteFunnel !== null}
          title={t.funnels.deleteFunnelConfirm.title}
          description={formatMessage(t.funnels.deleteFunnelConfirm.body, {
            name: pendingDeleteFunnel?.name ?? '',
            count: funnelPages.filter((p) => p.funnel_id === pendingDeleteFunnel?.id).length,
          })}
          confirmLabel={t.funnels.deleteFunnelConfirm.confirm}
          cancelLabel={t.common.cancel}
          destructive
          onConfirm={() => void handleConfirmDeleteFunnel()}
          onCancel={() => setPendingDeleteFunnel(null)}
        />

        <ConfirmDialog
          open={pendingDeletePage !== null}
          title={t.funnels.deletePageConfirm.title}
          description={formatMessage(t.funnels.deletePageConfirm.body, {
            name: pendingDeletePage?.name ?? '',
          })}
          confirmLabel={t.funnels.deletePageConfirm.confirm}
          cancelLabel={t.common.cancel}
          destructive
          onConfirm={() => void handleConfirmDeletePage()}
          onCancel={() => setPendingDeletePage(null)}
        />
      </>
    );
  }

  // === LIST SUBVIEW ===
  const funnelQuotaLabel = formatMessage(t.funnels.quotas.funnels, {
    used: funnelLimit.used,
    limit: funnelLimit.isUnlimited
      ? t.funnels.quotas.unlimited
      : String(funnelLimit.limit ?? 0),
  });
  const pageQuotaLabel = formatMessage(t.funnels.quotas.pages, {
    used: pageLimit.used,
    limit: pageLimit.isUnlimited
      ? t.funnels.quotas.unlimited
      : String(pageLimit.limit ?? 0),
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-text-primary">
              {t.funnels.title}
            </h1>
            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
              {t.funnels.badge}
            </span>
          </div>
          <p className="text-[13px] text-text-secondary">{t.funnels.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0" ref={createMenuRef}>
          <div className="relative">
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateMenuOpen((prev) => !prev)}
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              <span>{t.funnels.createButton}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" strokeWidth={1.75} />
            </Button>

            {createMenuOpen && (
              <div
                className="absolute right-0 mt-1.5 w-52 rounded-[var(--radius-card)] surface-elevated-panel p-1.5 z-40 flex flex-col gap-0.5"
                onMouseLeave={() => setCreateMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    setTemplateModalOpen(true);
                  }}
                  className="w-full h-9 px-2.5 rounded-[6px] inline-flex items-center gap-2 text-[13px] font-medium text-text-primary hover:bg-state-hover text-left cursor-pointer"
                >
                  <LayoutTemplate className="h-4 w-4 text-text-secondary" strokeWidth={1.6} />
                  <span>{t.funnels.createFromTemplate}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    setFunnelModalState({
                      open: true,
                      mode: 'create',
                      funnel: null,
                      error: null,
                      showPlanLink: false,
                    });
                  }}
                  className="w-full h-9 px-2.5 rounded-[6px] inline-flex items-center gap-2 text-[13px] font-medium text-text-primary hover:bg-state-hover text-left cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-text-secondary" strokeWidth={1.6} />
                  <span>{t.funnels.createBlank}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filters + Plan Quotas */}
      <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="h-3.5 w-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.6}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.funnels.searchPlaceholder}
              className="w-full h-8 pl-8 pr-3 rounded-[var(--radius-control)] border border-border-default bg-surface-card text-[12px] text-text-primary focus:outline-none focus:border-border-strong"
            />
          </div>

          <div className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset p-0.5">
            {(['all', 'published', 'draft', 'archived'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={cn(
                  'h-7 px-2.5 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer',
                  statusFilter === key
                    ? 'bg-surface-elevated text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {t.funnels.filters[key]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-text-secondary tabular-nums shrink-0">
          <span>{funnelQuotaLabel}</span>
          <span className="h-3.5 w-px bg-border-subtle" aria-hidden="true" />
          <span>{pageQuotaLabel}</span>
        </div>
      </div>

      {/* Funnel List */}
      {funnels.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-dashed border-border-default bg-surface-panel p-12 text-center flex flex-col items-center gap-3">
          <span className="h-11 w-11 rounded-full bg-surface-inset inline-flex items-center justify-center text-text-secondary">
            <Filter className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <h2 className="text-[16px] font-semibold text-text-primary">
            {t.funnels.list.emptyTitle}
          </h2>
          <p className="text-[13px] text-text-secondary max-w-md">
            {t.funnels.list.emptyBody}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button type="button" size="sm" onClick={() => setTemplateModalOpen(true)}>
              <LayoutTemplate className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{t.funnels.createFromTemplate}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setFunnelModalState({
                  open: true,
                  mode: 'create',
                  funnel: null,
                  error: null,
                  showPlanLink: false,
                })
              }
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{t.funnels.createBlank}</span>
            </Button>
          </div>
        </div>
      ) : filteredFunnels.length === 0 ? (
        <div className="rounded-[var(--radius-card)] bg-surface-panel p-8 text-center text-[13px] text-text-muted">
          {t.funnels.list.noMatches}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredFunnels.map((funnel) => {
            const metrics = computeFunnelMetrics(funnel, funnelPages, trackingEvents);
            const firstPage = sortFunnelPages(
              funnelPages.filter((p) => p.funnel_id === funnel.id),
            )[0];
            return (
              <div
                key={funnel.id}
                className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-border-default transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  {/* Minimal monochrome thumbnail preview block per Anexo B */}
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(funnel.id)}
                    className="h-14 w-20 rounded-[8px] border border-border-subtle bg-surface-panel p-2 flex flex-col justify-between shrink-0 cursor-pointer hover:border-border-strong transition-colors"
                    aria-label={t.funnels.list.openDetail}
                  >
                    <div className="h-1.5 w-10 rounded-full bg-text-primary/25" />
                    <div className="flex flex-col gap-1">
                      <div className="h-1 w-full rounded-full bg-text-primary/15" />
                      <div className="h-1 w-2/3 rounded-full bg-text-primary/15" />
                    </div>
                  </button>

                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(funnel.id)}
                        className="text-[15px] font-semibold text-text-primary hover:underline text-left truncate cursor-pointer"
                      >
                        {funnel.name}
                      </button>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-[10px] font-semibold shrink-0',
                          funnel.status === 'published' && 'bg-[var(--success-bg)] text-success',
                          funnel.status === 'draft' && 'bg-surface-inset text-text-secondary',
                          funnel.status === 'archived' && 'bg-[var(--warning-bg)] warning-readable',
                        )}
                      >
                        {t.funnels.statuses[funnel.status]}
                      </span>
                      {funnel.cloned_from_funnel_id && (
                        <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-subtle px-2 py-0.5 text-[10px] font-medium text-text-muted shrink-0">
                          {t.funnels.list.clonedBadge}
                        </span>
                      )}
                      {funnel.source_resource_id && !funnel.cloned_from_funnel_id && (
                        <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-subtle px-2 py-0.5 text-[10px] font-medium text-text-muted shrink-0">
                          {t.funnels.list.templateBadge}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text-secondary tabular-nums">
                      <span className="font-mono text-[11px] text-text-muted">/{funnel.slug}</span>
                      <span>
                        {formatMessage(t.funnels.list.pagesMetric, {
                          published: metrics.publishedPages,
                          total: metrics.totalPages,
                        })}
                      </span>
                      <span>
                        {formatMessage(t.funnels.list.leadsMetric, {
                          count: metrics.leadsCount,
                        })}
                      </span>
                      <span className="hidden sm:inline">
                        {formatMessage(t.funnels.list.visitsMetric, {
                          count: metrics.visitsCount,
                        })}
                      </span>
                      <span className="hidden md:inline text-text-muted">
                        {formatMessage(t.funnels.list.updatedLabel, {
                          date: formatUpdatedDate(funnel.updated_at),
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenDetail(funnel.id)}
                  >
                    <span>{t.funnels.list.openDetail}</span>
                  </Button>
                  {firstPage && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleOpenBuilder(funnel.id, firstPage.id)}
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.funnels.list.openBuilder}</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleDuplicateFunnel(funnel)}
                    title={t.funnels.list.duplicate}
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShareTargetFunnel(funnel)}
                    title={t.funnels.list.share}
                  >
                    <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleToggleArchive(funnel)}
                    title={
                      funnel.status === 'archived'
                        ? t.funnels.list.restore
                        : t.funnels.list.archive
                    }
                  >
                    {funnel.status === 'archived' ? (
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => setPendingDeleteFunnel(funnel)}
                    title={t.funnels.list.delete}
                    className="text-danger hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiet contextual note */}
      <p className="text-[11px] text-text-muted rounded-[var(--radius-control)] bg-surface-panel px-3 py-2">
        {t.funnels.nextBlockNote}
      </p>

      {/* Modals */}
      <FunnelFormModal
        open={funnelModalState.open}
        mode={funnelModalState.mode}
        funnel={funnelModalState.funnel}
        saving={busy}
        errorMsg={funnelModalState.error}
        showPlanLink={funnelModalState.showPlanLink}
        onGoToPlans={onGoToPlans}
        onSubmit={handleFunnelFormSubmit}
        onCancel={() =>
          setFunnelModalState((prev) => ({ ...prev, open: false, error: null }))
        }
      />

      {organizationId && actorUserId && (
        <CreateFunnelModal
          open={templateModalOpen}
          organizationId={organizationId}
          userId={actorUserId}
          locale={locale}
          onCreated={async (funnel, pages) => {
            await onDataChanged();
            setSelectedFunnelId(funnel.id);
            setEditorPageId(pages[0]?.id ?? null);
            setViewMode('detail');
          }}
          onGoToPlans={onGoToPlans}
          onClose={() => setTemplateModalOpen(false)}
        />
      )}

      {shareTargetFunnel && (
        <ShareFunnelModal
          open={true}
          organizationId={organizationId}
          funnelId={shareTargetFunnel.id}
          funnelName={shareTargetFunnel.name}
          onClose={() => setShareTargetFunnel(null)}
        />
      )}

      <ConfirmDialog
        open={pendingDeleteFunnel !== null}
        title={t.funnels.deleteFunnelConfirm.title}
        description={formatMessage(t.funnels.deleteFunnelConfirm.body, {
          name: pendingDeleteFunnel?.name ?? '',
          count: funnelPages.filter((p) => p.funnel_id === pendingDeleteFunnel?.id).length,
        })}
        confirmLabel={t.funnels.deleteFunnelConfirm.confirm}
        cancelLabel={t.common.cancel}
        destructive
        onConfirm={() => void handleConfirmDeleteFunnel()}
        onCancel={() => setPendingDeleteFunnel(null)}
      />
    </div>
  );
}
