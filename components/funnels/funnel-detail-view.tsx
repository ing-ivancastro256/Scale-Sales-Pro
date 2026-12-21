'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  ExternalLink,
  Eye,
  GripVertical,
  Pencil,
  Plus,
  Rocket,
  Settings2,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Funnel, FunnelPage, TrackingEvent } from '@/types/database';
import {
  computeFunnelMetrics,
  reorderFunnelPagesByIds,
  sortFunnelPages,
} from '@/domain/funnels';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SortablePageRowProps {
  page: FunnelPage;
  funnelSlug: string;
  index: number;
  total: number;
  busy: boolean;
  onEditInBuilder: (pageId: string) => void;
  onEditMeta: (page: FunnelPage) => void;
  onMove: (pageId: string, direction: 'up' | 'down') => void;
  onDuplicate: (page: FunnelPage) => void;
  onDelete: (page: FunnelPage) => void;
}

function ReorderablePageRow({
  page,
  funnelSlug,
  index,
  total,
  busy,
  onEditInBuilder,
  onEditMeta,
  onMove,
  onDuplicate,
  onDelete,
}: SortablePageRowProps) {
  const { t } = useApp();
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    transform,
    isDragging,
  } = useDraggable({ id: page.id });

  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: page.id });

  const combinedRef = (node: HTMLDivElement | null) => {
    setDragRef(node);
    setDropRef(node);
  };

  const style: React.CSSProperties = transform
    ? { transform: CSS.Translate.toString(transform) }
    : {};

  const draftHref = `/preview/${funnelSlug}/${page.slug}?mode=draft`;
  const liveHref = `/preview/${funnelSlug}/${page.slug}`;

  return (
    <div
      ref={combinedRef}
      style={style}
      className={cn(
        'rounded-[var(--radius-card)] border bg-surface-card p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors',
        isOver && !isDragging
          ? 'border-border-strong bg-state-hover'
          : 'border-border-subtle',
        isDragging && 'opacity-65 shadow-lg z-20',
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t.funnels.detail.dragHandle}
          title={t.funnels.detail.dragHandle}
          className="h-8 w-6 rounded-[6px] inline-flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-state-hover cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="h-4 w-4" strokeWidth={1.6} />
        </button>

        <span className="h-7 w-7 rounded-full bg-surface-inset text-[12px] font-semibold text-text-primary tabular-nums inline-flex items-center justify-center shrink-0">
          {index + 1}
        </span>

        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onEditInBuilder(page.id)}
              className="text-[14px] font-semibold text-text-primary hover:underline text-left truncate cursor-pointer"
            >
              {page.name}
            </button>
            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[10px] font-semibold text-text-secondary shrink-0">
              {t.funnels.pageTypes[page.page_type]}
            </span>
            <span
              className={cn(
                'inline-flex items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-[10px] font-semibold shrink-0',
                page.status === 'published'
                  ? 'bg-[var(--success-bg)] text-success'
                  : 'bg-surface-panel text-text-secondary',
              )}
            >
              {t.funnels.pageStatuses[page.status]}
            </span>
          </div>
          <span className="text-[11px] font-mono text-text-muted truncate">
            /{funnelSlug}/{page.slug}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pl-9 lg:pl-0 shrink-0">
        <div className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset p-0.5">
          <button
            type="button"
            disabled={busy || index === 0}
            onClick={() => onMove(page.id, 'up')}
            title={t.funnels.detail.moveUp}
            aria-label={t.funnels.detail.moveUp}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-primary hover:bg-surface-elevated disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            disabled={busy || index === total - 1}
            onClick={() => onMove(page.id, 'down')}
            title={t.funnels.detail.moveDown}
            aria-label={t.funnels.detail.moveDown}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-primary hover:bg-surface-elevated disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
        </div>

        <Link
          href={draftHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[var(--radius-control)] border border-border-subtle text-[12px] font-medium text-text-secondary hover:text-text-primary hover:bg-state-hover transition-colors"
          title={t.funnels.detail.viewDraft}
        >
          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden xl:inline">{t.funnels.detail.viewDraft}</span>
        </Link>

        <Link
          href={liveHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[var(--radius-control)] border border-border-default text-[12px] font-medium text-text-primary hover:bg-state-hover transition-colors"
          title={t.funnels.detail.viewLive}
        >
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden xl:inline">{t.funnels.detail.viewLive}</span>
        </Link>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => onEditMeta(page)}
          title={t.funnels.detail.editMeta}
        >
          <Settings2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden sm:inline">{t.funnels.detail.editMeta}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => onDuplicate(page)}
          title={t.funnels.detail.duplicatePage}
        >
          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => onDelete(page)}
          title={t.funnels.detail.deletePage}
          className="text-danger hover:text-danger"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={() => onEditInBuilder(page.id)}
        >
          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{t.funnels.detail.openInBuilder}</span>
        </Button>
      </div>
    </div>
  );
}

export interface FunnelDetailViewProps {
  funnel: Funnel;
  pages: FunnelPage[];
  trackingEvents: TrackingEvent[];
  busy: boolean;
  publishingAll: boolean;
  onBack: () => void;
  onEditFunnel: () => void;
  onPublishAll: () => void;
  onShareFunnel: () => void;
  onDuplicateFunnel: () => void;
  onDeleteFunnel: () => void;
  onAddPage: () => void;
  onOpenBuilder: (pageId: string) => void;
  onEditPageMeta: (page: FunnelPage) => void;
  onMovePage: (pageId: string, direction: 'up' | 'down') => void;
  onReorderPages: (orderedPages: FunnelPage[]) => void;
  onDuplicatePage: (page: FunnelPage) => void;
  onDeletePage: (page: FunnelPage) => void;
}

export function FunnelDetailView({
  funnel,
  pages,
  trackingEvents,
  busy,
  publishingAll,
  onBack,
  onEditFunnel,
  onPublishAll,
  onShareFunnel,
  onDuplicateFunnel,
  onDeleteFunnel,
  onAddPage,
  onOpenBuilder,
  onEditPageMeta,
  onMovePage,
  onReorderPages,
  onDuplicatePage,
  onDeletePage,
}: FunnelDetailViewProps) {
  const { t } = useApp();
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const sortedPages = useMemo(() => sortFunnelPages(pages), [pages]);
  const metrics = useMemo(
    () => computeFunnelMetrics(funnel, sortedPages, trackingEvents),
    [funnel, sortedPages, trackingEvents],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    setDraggingId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = sortedPages.map((p) => p.id);
    const fromIdx = ids.indexOf(String(active.id));
    const toIdx = ids.indexOf(String(over.id));
    if (fromIdx < 0 || toIdx < 0) return;

    const nextIds = [...ids];
    const [moved] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, moved);
    const reordered = reorderFunnelPagesByIds(sortedPages, nextIds);
    onReorderPages(reordered);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary hover:text-text-primary w-fit cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>{t.funnels.detail.backToList}</span>
        </button>

        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-text-primary">
                {funnel.name}
              </h1>
              <span
                className={cn(
                  'inline-flex items-center rounded-[var(--radius-pill)] px-2.5 py-0.5 text-[11px] font-semibold',
                  funnel.status === 'published' && 'bg-[var(--success-bg)] text-success',
                  funnel.status === 'draft' && 'bg-surface-inset text-text-secondary',
                  funnel.status === 'archived' && 'bg-[var(--warning-bg)] warning-readable',
                )}
              >
                {t.funnels.statuses[funnel.status]}
              </span>
            </div>
            <span className="text-[12px] font-mono text-text-muted">/{funnel.slug}</span>
            {funnel.description && (
              <p className="text-[13px] text-text-secondary max-w-2xl leading-relaxed">
                {funnel.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button type="button" variant="secondary" size="sm" onClick={onEditFunnel}>
              <Settings2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.funnels.detail.editFunnel}</span>
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onShareFunnel}>
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.funnels.detail.shareFunnel}</span>
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onDuplicateFunnel} disabled={busy}>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">{t.funnels.detail.duplicateFunnel}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onDeleteFunnel}
              disabled={busy}
              className="text-danger hover:text-danger"
              title={t.funnels.detail.deleteFunnel}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
            <Button
              type="button"
              size="sm"
              loading={publishingAll}
              disabled={publishingAll || busy || sortedPages.length === 0}
              onClick={onPublishAll}
            >
              <Rocket className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>
                {publishingAll
                  ? t.funnels.detail.publishingAll
                  : t.funnels.detail.publishAll}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Funnel KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.funnels.detail.statsPages}</span>
          <span className="text-[24px] font-semibold text-text-primary tabular-nums">
            {metrics.publishedPages}/{metrics.totalPages}
          </span>
        </div>
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.funnels.detail.statsLeads}</span>
          <span className="text-[24px] font-semibold text-text-primary tabular-nums">
            {metrics.leadsCount}
          </span>
        </div>
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.funnels.detail.statsVisits}</span>
          <span className="text-[24px] font-semibold text-text-primary tabular-nums">
            {metrics.visitsCount}
          </span>
        </div>
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.funnels.detail.statsOrder}</span>
          <span className="text-[24px] font-semibold text-text-primary tabular-nums">
            {sortedPages.length}
          </span>
        </div>
      </div>

      {/* Active next_page sequence */}
      <div className="rounded-[var(--radius-card)] bg-surface-panel px-4 py-3 flex flex-col gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          {t.funnels.detail.flowTitle}
        </span>
        {sortedPages.length === 0 ? (
          <span className="text-[12px] text-text-muted">{t.funnels.detail.flowEmpty}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            {sortedPages.map((p, idx) => (
              <React.Fragment key={p.id}>
                <button
                  type="button"
                  onClick={() => onOpenBuilder(p.id)}
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-border-subtle bg-surface-card px-2.5 py-1 text-text-primary font-medium hover:border-border-strong cursor-pointer"
                >
                  <span className="text-text-muted tabular-nums">{idx + 1}.</span>
                  <span>{p.name}</span>
                </button>
                {idx < sortedPages.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted shrink-0" strokeWidth={1.6} />
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Ordered pages management */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[16px] font-semibold text-text-primary">
              {t.funnels.detail.pagesTitle}
            </h2>
            <p className="text-[12px] text-text-secondary">
              {t.funnels.detail.pagesSubtitle}
            </p>
          </div>
          <Button type="button" size="sm" onClick={onAddPage} disabled={busy}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>{t.funnels.detail.addPage}</span>
          </Button>
        </div>

        {sortedPages.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-dashed border-border-default bg-surface-panel p-10 text-center flex flex-col items-center gap-3">
            <h3 className="text-[15px] font-semibold text-text-primary">
              {t.funnels.detail.emptyPagesTitle}
            </h3>
            <p className="text-[13px] text-text-secondary max-w-md">
              {t.funnels.detail.emptyPagesBody}
            </p>
            <Button type="button" size="sm" onClick={onAddPage}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{t.funnels.detail.addPage}</span>
            </Button>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={(e) => setDraggingId(String(e.active.id))}
            onDragCancel={() => setDraggingId(null)}
            onDragEnd={handleDragEnd}
          >
            <div className={cn('flex flex-col gap-2', draggingId && 'select-none')}>
              {sortedPages.map((page, index) => (
                <ReorderablePageRow
                  key={page.id}
                  page={page}
                  funnelSlug={funnel.slug}
                  index={index}
                  total={sortedPages.length}
                  busy={busy}
                  onEditInBuilder={onOpenBuilder}
                  onEditMeta={onEditPageMeta}
                  onMove={onMovePage}
                  onDuplicate={onDuplicatePage}
                  onDelete={onDeletePage}
                />
              ))}
            </div>
          </DndContext>
        )}
      </div>

      {/* Quiet contextual note */}
      <p className="text-[11px] text-text-muted rounded-[var(--radius-control)] bg-surface-panel px-3 py-2">
        {t.funnels.detail.domainNote}
      </p>
    </div>
  );
}
