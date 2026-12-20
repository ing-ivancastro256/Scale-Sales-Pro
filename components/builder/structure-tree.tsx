'use client';

import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  AppWindow,
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  Columns2,
  Copy,
  FileText,
  GripVertical,
  Heading,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  List,
  ListChecks,
  Minus,
  MousePointerClick,
  MoveVertical,
  Pilcrow,
  PlayCircle,
  Share2,
  Sparkles,
  Square,
  TextCursorInput,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import {
  isInnerColumnsNode,
  type ElementNode,
  type PageDocument,
} from '@/domain/builder/schema';
import type { DragPayload } from '@/domain/builder/dnd';
import { getNodeShortPreview } from '@/domain/builder/operations';
import { useApp } from '@/components/providers/app-providers';
import { ColumnChildDropSlot, SectionDropSlot } from './dnd-slots';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

interface StructureTreeProps {
  pageName: string;
  document: PageDocument;
  selectedId: string | null;
  activeDrag: DragPayload | null;
  onSelect: (id: string, options?: { scroll?: boolean }) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onRequestDelete: (id: string) => void;
}

function ElementIcon({ type }: { type: string }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-text-muted';
  switch (type) {
    case 'heading':
      return <Heading className={cls} strokeWidth={1.5} />;
    case 'paragraph':
      return <Pilcrow className={cls} strokeWidth={1.5} />;
    case 'bullet_list':
      return <List className={cls} strokeWidth={1.5} />;
    case 'rich_text':
      return <Type className={cls} strokeWidth={1.5} />;
    case 'image':
      return <ImageIcon className={cls} strokeWidth={1.5} />;
    case 'video':
      return <PlayCircle className={cls} strokeWidth={1.5} />;
    case 'audio':
      return <Volume2 className={cls} strokeWidth={1.5} />;
    case 'icon':
      return <Sparkles className={cls} strokeWidth={1.5} />;
    case 'button':
      return <MousePointerClick className={cls} strokeWidth={1.5} />;
    case 'popup_button':
      return <AppWindow className={cls} strokeWidth={1.5} />;
    case 'form':
    case 'form_inline':
    case 'form_ssp':
      return <TextCursorInput className={cls} strokeWidth={1.5} />;
    case 'form_two_step':
      return <ListChecks className={cls} strokeWidth={1.5} />;
    case 'calendar_ssp':
      return <Calendar className={cls} strokeWidth={1.5} />;
    case 'divider':
      return <Minus className={cls} strokeWidth={1.5} />;
    case 'spacer':
      return <MoveVertical className={cls} strokeWidth={1.5} />;
    case 'countdown':
      return <Clock className={cls} strokeWidth={1.5} />;
    case 'faq':
      return <HelpCircle className={cls} strokeWidth={1.5} />;
    case 'social_links':
      return <Share2 className={cls} strokeWidth={1.5} />;
    default:
      return <Square className={cls} strokeWidth={1.5} />;
  }
}

function TreeDragHandle({
  id,
  payload,
  title,
}: {
  id: string;
  payload: DragPayload;
  title: string;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id,
    data: payload,
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      className="h-4 w-4 inline-flex items-center justify-center rounded text-text-muted hover:text-text-primary hover:bg-state-hover cursor-grab active:cursor-grabbing touch-none shrink-0"
      {...attributes}
      {...listeners}
    >
      <GripVertical className="h-3 w-3" strokeWidth={1.75} />
    </button>
  );
}

function TreeElementRow({
  el,
  label,
  index,
  total,
  depth,
  isSelected,
  dragHandleLabel,
  onSelect,
  quickActions,
}: {
  el: ElementNode;
  label: string;
  index: number;
  total: number;
  depth: number;
  isSelected: boolean;
  dragHandleLabel: string;
  onSelect: (id: string, options?: { scroll?: boolean }) => void;
  quickActions: React.ReactNode;
}) {
  const payload: DragPayload = {
    source: 'tree',
    nodeId: el.id,
    nodeKind: 'element',
    elementType: el.type,
    label,
  };
  return (
    <div
      role="button"
      tabIndex={0}
      data-index={index}
      data-total={total}
      onClick={() => onSelect(el.id, { scroll: true })}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(el.id, { scroll: true });
        }
      }}
      style={{ paddingLeft: `${depth * 10 + 6}px` }}
      className={cn(
        'group flex items-center justify-between gap-1 py-1 pr-1.5 rounded-[6px] text-[12px] cursor-pointer transition-colors',
        isSelected
          ? 'text-text-primary font-semibold'
          : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
      )}
    >
      <div
        className={cn(
          'flex items-center gap-1 min-w-0 flex-1 pl-1 border-l-2',
          isSelected ? 'border-[var(--editor-select-element)]' : 'border-transparent',
        )}
      >
        <TreeDragHandle
          id={`tree-drag:${el.id}`}
          payload={payload}
          title={dragHandleLabel}
        />
        <ElementIcon type={el.type} />
        <span className="truncate">{label}</span>
      </div>
      {quickActions}
    </div>
  );
}

export function StructureTree({
  pageName,
  document,
  selectedId,
  activeDrag,
  onSelect,
  onMove,
  onDuplicate,
  onRequestDelete,
}: StructureTreeProps) {
  const { t } = useApp();
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const toggleCollapse = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getElementLabel = (el: ElementNode): string => {
    const labels = t.builder.b24.elementLabels;
    const base = labels[el.type as keyof typeof labels] ?? el.type;
    const typeName =
      el.type === 'heading'
        ? `${base} H${el.props.level === 1 || el.props.level === 2 || el.props.level === 3 || el.props.level === 4 ? el.props.level : 2}`
        : base;
    const preview = getNodeShortPreview(el);
    return preview ? `${typeName}: ${preview}` : typeName;
  };

  const renderQuickActions = (
    id: string,
    index: number,
    total: number,
    isSelected: boolean,
  ) => (
    <div
      className={cn(
        'items-center gap-0.5 shrink-0 ml-1',
        isSelected ? 'inline-flex' : 'hidden group-hover:inline-flex',
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        disabled={index === 0}
        onClick={() => onMove(id, 'up')}
        title={t.builder.b22.ribbon.moveUp}
        aria-label={t.builder.b22.ribbon.moveUp}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-state-hover disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
      >
        <ArrowUp className="h-3 w-3" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={() => onMove(id, 'down')}
        title={t.builder.b22.ribbon.moveDown}
        aria-label={t.builder.b22.ribbon.moveDown}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-state-hover disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
      >
        <ArrowDown className="h-3 w-3" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => onDuplicate(id)}
        title={t.builder.b22.ribbon.duplicate}
        aria-label={t.builder.b22.ribbon.duplicate}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-state-hover cursor-pointer"
      >
        <Copy className="h-3 w-3" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => onRequestDelete(id)}
        title={t.builder.b22.ribbon.delete}
        aria-label={t.builder.b22.ribbon.delete}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-[var(--danger-bg)] text-danger cursor-pointer"
      >
        <Trash2 className="h-3 w-3" strokeWidth={1.75} />
      </button>
    </div>
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3.5 py-3 border-b border-border-subtle flex flex-col gap-0.5 shrink-0">
        <span className="text-[13px] font-semibold text-text-primary">
          {t.builder.b22.structure.title}
        </span>
        <span className="text-[11px] text-text-muted">
          {t.builder.b22.structure.subtitle}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-0.5">
        <div className="flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-semibold text-text-primary">
          <FileText className="h-3.5 w-3.5 shrink-0 text-text-secondary" strokeWidth={1.5} />
          <span className="truncate">{pageName}</span>
        </div>

        {document.sections.length === 0 ? (
          <p className="px-3 py-4 text-[12px] text-text-muted text-center">
            {t.builder.b22.structure.empty}
          </p>
        ) : (
          <>
            <SectionDropSlot
              id="slot:tree:section:0"
              index={0}
              document={document}
              activeDrag={activeDrag}
            />
            {document.sections.map((section, sIdx) => {
              const secCollapsed = collapsed.has(section.id);
              const secSelected = selectedId === section.id;
              const secLabel = `${t.builder.b22.nodeNames.section} ${sIdx + 1}`;
              return (
                <React.Fragment key={section.id}>
                  <div className="flex flex-col gap-0.5">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelect(section.id, { scroll: true })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect(section.id, { scroll: true });
                        }
                      }}
                      className={cn(
                        'group flex items-center justify-between gap-1 py-1.5 px-1 rounded-[6px] text-[12px] cursor-pointer transition-colors',
                        secSelected
                          ? 'bg-[var(--warning-bg)] text-text-primary font-semibold'
                          : 'text-text-primary hover:bg-state-hover',
                      )}
                    >
                      <div className="flex items-center gap-1 min-w-0 flex-1">
                        <TreeDragHandle
                          id={`tree-drag:${section.id}`}
                          payload={{
                            source: 'tree',
                            nodeId: section.id,
                            nodeKind: 'section',
                            label: secLabel,
                          }}
                          title={t.builder.b23.dragHandle}
                        />
                        <button
                          type="button"
                          onClick={(e) => toggleCollapse(section.id, e)}
                          aria-label={
                            secCollapsed
                              ? t.builder.b22.structure.expand
                              : t.builder.b22.structure.collapse
                          }
                          className="h-4 w-4 inline-flex items-center justify-center rounded hover:bg-state-hover shrink-0 cursor-pointer"
                        >
                          {secCollapsed ? (
                            <ChevronRight className="h-3 w-3" strokeWidth={1.75} />
                          ) : (
                            <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
                          )}
                        </button>
                        <Layers
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--editor-select-section)' }}
                          strokeWidth={1.5}
                        />
                        <span className="truncate">{secLabel}</span>
                        <span className="text-[11px] text-text-muted shrink-0 tabular-nums">
                          ({formatMessage(t.builder.b22.structure.columnsCount, {
                            count: section.columns.length,
                          })})
                        </span>
                      </div>
                      {renderQuickActions(
                        section.id,
                        sIdx,
                        document.sections.length,
                        secSelected,
                      )}
                    </div>

                    {!secCollapsed &&
                      section.columns.map((col, cIdx) => {
                        const colCollapsed = collapsed.has(col.id);
                        const colSelected = selectedId === col.id;
                        return (
                          <div key={col.id} className="flex flex-col gap-0.5">
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => onSelect(col.id, { scroll: true })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onSelect(col.id, { scroll: true });
                                }
                              }}
                              style={{ paddingLeft: '20px' }}
                              className={cn(
                                'flex items-center gap-1 py-1 pr-2 rounded-[6px] text-[12px] cursor-pointer transition-colors',
                                colSelected
                                  ? 'bg-state-active text-text-primary font-semibold'
                                  : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
                              )}
                            >
                              <button
                                type="button"
                                onClick={(e) => toggleCollapse(col.id, e)}
                                aria-label={
                                  colCollapsed
                                    ? t.builder.b22.structure.expand
                                    : t.builder.b22.structure.collapse
                                }
                                className="h-4 w-4 inline-flex items-center justify-center rounded hover:bg-state-hover shrink-0 cursor-pointer"
                              >
                                {colCollapsed ? (
                                  <ChevronRight className="h-3 w-3" strokeWidth={1.75} />
                                ) : (
                                  <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
                                )}
                              </button>
                              <Columns2 className="h-3 w-3 shrink-0 text-text-muted" strokeWidth={1.5} />
                              <span className="truncate">
                                {t.builder.b22.nodeNames.column} {cIdx + 1}
                              </span>
                              <span className="text-[11px] text-text-muted shrink-0 tabular-nums ml-auto">
                                {col.children.length}
                              </span>
                            </div>

                            {!colCollapsed && (
                              <>
                                <ColumnChildDropSlot
                                  id={`slot:tree:${section.id}:${col.id}:0`}
                                  sectionId={section.id}
                                  columnId={col.id}
                                  index={0}
                                  document={document}
                                  activeDrag={activeDrag}
                                  compactTree
                                />
                                {col.children.map((child, chIdx) => {
                                  if (isInnerColumnsNode(child)) {
                                    const icCollapsed = collapsed.has(child.id);
                                    const icSelected = selectedId === child.id;
                                    return (
                                      <React.Fragment key={child.id}>
                                        <div className="flex flex-col gap-0.5">
                                          <div
                                            role="button"
                                            tabIndex={0}
                                            onClick={() => onSelect(child.id, { scroll: true })}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                onSelect(child.id, { scroll: true });
                                              }
                                            }}
                                            style={{ paddingLeft: '28px' }}
                                            className={cn(
                                              'group flex items-center justify-between gap-1 py-1 pr-1.5 rounded-[6px] text-[12px] cursor-pointer transition-colors',
                                              icSelected
                                                ? 'bg-[var(--warning-bg)] text-text-primary font-semibold'
                                                : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
                                            )}
                                          >
                                            <div className="flex items-center gap-1 min-w-0 flex-1">
                                              <TreeDragHandle
                                                id={`tree-drag:${child.id}`}
                                                payload={{
                                                  source: 'tree',
                                                  nodeId: child.id,
                                                  nodeKind: 'inner_columns',
                                                  label: t.builder.b22.nodeNames.inner_columns,
                                                }}
                                                title={t.builder.b23.dragHandle}
                                              />
                                              <button
                                                type="button"
                                                onClick={(e) => toggleCollapse(child.id, e)}
                                                aria-label={
                                                  icCollapsed
                                                    ? t.builder.b22.structure.expand
                                                    : t.builder.b22.structure.collapse
                                                }
                                                className="h-4 w-4 inline-flex items-center justify-center rounded hover:bg-state-hover shrink-0 cursor-pointer"
                                              >
                                                {icCollapsed ? (
                                                  <ChevronRight className="h-3 w-3" strokeWidth={1.75} />
                                                ) : (
                                                  <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
                                                )}
                                              </button>
                                              <Columns2
                                                className="h-3 w-3 shrink-0"
                                                style={{ color: 'var(--editor-select-section)' }}
                                                strokeWidth={1.5}
                                              />
                                              <span className="truncate">
                                                {t.builder.b22.nodeNames.inner_columns}
                                              </span>
                                            </div>
                                            {renderQuickActions(
                                              child.id,
                                              chIdx,
                                              col.children.length,
                                              icSelected,
                                            )}
                                          </div>

                                          {!icCollapsed &&
                                            child.columns.map((innerCol, icolIdx) => {
                                              const icolSelected = selectedId === innerCol.id;
                                              return (
                                                <div key={innerCol.id} className="flex flex-col gap-0.5">
                                                  <div
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() =>
                                                      onSelect(innerCol.id, { scroll: true })
                                                    }
                                                    onKeyDown={(e) => {
                                                      if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        onSelect(innerCol.id, { scroll: true });
                                                      }
                                                    }}
                                                    style={{ paddingLeft: '42px' }}
                                                    className={cn(
                                                      'flex items-center gap-1.5 py-1 pr-2 rounded-[6px] text-[11px] cursor-pointer transition-colors',
                                                      icolSelected
                                                        ? 'bg-state-active text-text-primary font-semibold'
                                                        : 'text-text-muted hover:bg-state-hover hover:text-text-primary',
                                                    )}
                                                  >
                                                    <Columns2
                                                      className="h-3 w-3 shrink-0"
                                                      strokeWidth={1.5}
                                                    />
                                                    <span className="truncate">
                                                      {t.builder.b22.nodeNames.inner_column}{' '}
                                                      {icolIdx + 1}
                                                    </span>
                                                  </div>
                                                  <ColumnChildDropSlot
                                                    id={`slot:tree:${section.id}:${col.id}:${child.id}:${innerCol.id}:0`}
                                                    sectionId={section.id}
                                                    columnId={col.id}
                                                    innerColumnsId={child.id}
                                                    innerColumnId={innerCol.id}
                                                    index={0}
                                                    document={document}
                                                    activeDrag={activeDrag}
                                                    compactTree
                                                  />
                                                  {innerCol.children.map((innerEl, elIdx) => (
                                                    <React.Fragment key={innerEl.id}>
                                                      <TreeElementRow
                                                        el={innerEl}
                                                        label={getElementLabel(innerEl)}
                                                        index={elIdx}
                                                        total={innerCol.children.length}
                                                        depth={4}
                                                        isSelected={selectedId === innerEl.id}
                                                        dragHandleLabel={t.builder.b23.dragHandle}
                                                        onSelect={onSelect}
                                                        quickActions={renderQuickActions(
                                                          innerEl.id,
                                                          elIdx,
                                                          innerCol.children.length,
                                                          selectedId === innerEl.id,
                                                        )}
                                                      />
                                                      <ColumnChildDropSlot
                                                        id={`slot:tree:${section.id}:${col.id}:${child.id}:${innerCol.id}:${elIdx + 1}`}
                                                        sectionId={section.id}
                                                        columnId={col.id}
                                                        innerColumnsId={child.id}
                                                        innerColumnId={innerCol.id}
                                                        index={elIdx + 1}
                                                        document={document}
                                                        activeDrag={activeDrag}
                                                        compactTree
                                                      />
                                                    </React.Fragment>
                                                  ))}
                                                </div>
                                              );
                                            })}
                                        </div>
                                        <ColumnChildDropSlot
                                          id={`slot:tree:${section.id}:${col.id}:${chIdx + 1}`}
                                          sectionId={section.id}
                                          columnId={col.id}
                                          index={chIdx + 1}
                                          document={document}
                                          activeDrag={activeDrag}
                                          compactTree
                                        />
                                      </React.Fragment>
                                    );
                                  }

                                  return (
                                    <React.Fragment key={child.id}>
                                      <TreeElementRow
                                        el={child}
                                        label={getElementLabel(child)}
                                        index={chIdx}
                                        total={col.children.length}
                                        depth={2}
                                        isSelected={selectedId === child.id}
                                        dragHandleLabel={t.builder.b23.dragHandle}
                                        onSelect={onSelect}
                                        quickActions={renderQuickActions(
                                          child.id,
                                          chIdx,
                                          col.children.length,
                                          selectedId === child.id,
                                        )}
                                      />
                                      <ColumnChildDropSlot
                                        id={`slot:tree:${section.id}:${col.id}:${chIdx + 1}`}
                                        sectionId={section.id}
                                        columnId={col.id}
                                        index={chIdx + 1}
                                        document={document}
                                        activeDrag={activeDrag}
                                        compactTree
                                      />
                                    </React.Fragment>
                                  );
                                })}
                              </>
                            )}
                          </div>
                        );
                      })}
                  </div>
                  <SectionDropSlot
                    id={`slot:tree:section:${sIdx + 1}`}
                    index={sIdx + 1}
                    document={document}
                    activeDrag={activeDrag}
                  />
                </React.Fragment>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
