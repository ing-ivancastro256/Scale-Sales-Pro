'use client';

import React, { useMemo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  isInnerColumnsNode,
  resolveResponsiveProps,
  sanitizeExternalUrl,
  type ColumnNode,
  type DeviceMode,
  type ElementNode,
  type InnerColumnsNode,
  type PageDocument,
  type PageSettings,
  type SectionNode,
  type SpacingBox,
} from '@/domain/builder/schema';
import type { DragPayload } from '@/domain/builder/dnd';
import { renderElementNode, type RendererContext, type RendererRefs } from '@/renderer/registry';
import { useApp } from '@/components/providers/app-providers';
import { NodeRibbon } from './node-ribbon';
import { ColumnChildDropSlot, SectionDropSlot } from './dnd-slots';
import { cn } from '@/lib/utils';

interface EditableCanvasProps {
  document: PageDocument;
  settings: PageSettings;
  device: DeviceMode;
  locale: 'es' | 'en';
  funnelId?: string;
  refs?: RendererRefs;
  selectedId: string | null;
  activeDrag: DragPayload | null;
  onSelect: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onSaveSectionAsBlock?: (sectionId: string) => void;
}

function toPaddingCss(box: Partial<SpacingBox> | undefined, fallback = 0): string {
  const t = typeof box?.top === 'number' ? box.top : fallback;
  const r = typeof box?.right === 'number' ? box.right : fallback;
  const b = typeof box?.bottom === 'number' ? box.bottom : fallback;
  const l = typeof box?.left === 'number' ? box.left : fallback;
  return `${t}px ${r}px ${b}px ${l}px`;
}

function getFlexAlign(align: 'left' | 'center' | 'right' | undefined): string {
  if (align === 'center') return 'center';
  if (align === 'right') return 'flex-end';
  return 'flex-start';
}

function getVerticalAlign(v: 'top' | 'center' | 'bottom' | undefined): string {
  if (v === 'center') return 'center';
  if (v === 'bottom') return 'flex-end';
  return 'flex-start';
}

function buildGridTemplate(
  columns: Array<{ width: number }>,
  device: DeviceMode,
  stackOnMobile = true,
): string {
  if (columns.length === 0) return '1fr';
  if (device === 'mobile' && stackOnMobile) return '1fr';
  if (device === 'tablet' && columns.length >= 3) {
    return 'repeat(2, minmax(0, 1fr))';
  }
  const total = columns.reduce((acc, col) => acc + (col.width || 1), 0);
  if (total <= 0) return `repeat(${columns.length}, minmax(0, 1fr))`;
  return columns
    .map((col) => `${Math.max(5, col.width || 1)}fr`)
    .join(' ');
}

function EditableElementItem({
  el,
  label,
  index,
  total,
  isSelected,
  ctx,
  ribbonLabels,
  dragLabel,
  onSelect,
  onMove,
  onDuplicate,
  onRequestDelete,
}: {
  el: ElementNode;
  label: string;
  index: number;
  total: number;
  isSelected: boolean;
  ctx: RendererContext;
  ribbonLabels: { moveUp: string; moveDown: string; duplicate: string; delete: string };
  dragLabel: string;
  onSelect: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onRequestDelete: (id: string) => void;
}) {
  const payload: DragPayload = {
    source: 'canvas',
    nodeId: el.id,
    nodeKind: 'element',
    elementType: el.type,
    label,
  };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `canvas-drag:${el.id}`,
    data: payload,
  });

  const isHiddenOnDevice = Boolean(el.visibility && el.visibility[ctx.device] === false);

  return (
    <div
      ref={setNodeRef}
      data-ssp-node-id={el.id}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(el.id);
      }}
      className={cn(
        'relative w-full group/el rounded-[4px] transition-all cursor-pointer',
        isDragging && 'opacity-35',
        isHiddenOnDevice && !isDragging && 'opacity-45',
        isSelected
          ? 'z-10'
          : 'hover:ring-1 hover:ring-[var(--editor-select-element)]/50',
      )}
      style={{
        boxShadow: isSelected
          ? '0 0 0 2px var(--editor-select-element)'
          : undefined,
      }}
    >
      <div
        className={cn(
          'absolute -top-7 left-0 transition-opacity',
          isSelected
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none group-hover/el:opacity-100 group-hover/el:pointer-events-auto',
        )}
      >
        <NodeRibbon
          tone="element"
          label={label}
          canMoveUp={index > 0}
          canMoveDown={index < total - 1}
          labels={ribbonLabels}
          dragHandleProps={{ label: dragLabel, attributes, listeners }}
          onMoveUp={() => onMove(el.id, 'up')}
          onMoveDown={() => onMove(el.id, 'down')}
          onDuplicate={() => onDuplicate(el.id)}
          onDelete={() => onRequestDelete(el.id)}
        />
      </div>

      <div className="pointer-events-none w-full">
        {renderElementNode(el, ctx)}
      </div>
    </div>
  );
}

function EditableInnerColumnsItem({
  node,
  sectionId,
  columnId,
  document,
  settings,
  device,
  index,
  total,
  selectedId,
  activeDrag,
  ctx,
  ribbonLabels,
  dragLabel,
  nodeLabel,
  getElementLabel,
  onSelect,
  onMove,
  onDuplicate,
  onRequestDelete,
}: {
  node: InnerColumnsNode;
  sectionId: string;
  columnId: string;
  document: PageDocument;
  settings: PageSettings;
  device: DeviceMode;
  index: number;
  total: number;
  selectedId: string | null;
  activeDrag: DragPayload | null;
  ctx: RendererContext;
  ribbonLabels: { moveUp: string; moveDown: string; duplicate: string; delete: string };
  dragLabel: string;
  nodeLabel: string;
  getElementLabel: (el: ElementNode) => string;
  onSelect: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onRequestDelete: (id: string) => void;
}) {
  const isSelected = selectedId === node.id;
  const payload: DragPayload = {
    source: 'canvas',
    nodeId: node.id,
    nodeKind: 'inner_columns',
    label: nodeLabel,
  };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `canvas-drag:${node.id}`,
    data: payload,
  });

  const resolved = resolveResponsiveProps(
    node.props as unknown as Record<string, unknown>,
    node.responsive,
    device,
  );
  const gap = typeof resolved.gap === 'number' ? resolved.gap : 16;

  const isHiddenOnDevice = Boolean(node.visibility && node.visibility[device] === false);

  return (
    <div
      ref={setNodeRef}
      data-ssp-node-id={node.id}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node.id);
      }}
      className={cn(
        'relative w-full group/ic rounded-[6px] transition-all cursor-pointer',
        isDragging && 'opacity-35',
        isHiddenOnDevice && !isDragging && 'opacity-45',
        !isSelected && 'hover:ring-1 hover:ring-[var(--editor-select-section)]/50',
      )}
      style={{
        boxShadow: isSelected
          ? '0 0 0 2px var(--editor-select-section)'
          : 'inset 0 0 0 1px rgba(13,13,13,0.1)',
        padding: resolved.padding
          ? toPaddingCss(resolved.padding as Partial<SpacingBox>)
          : '8px',
        backgroundColor:
          typeof resolved.background_color === 'string' && resolved.background_color.trim()
            ? resolved.background_color
            : undefined,
      }}
    >
      <div
        className={cn(
          'absolute -top-7 left-0 transition-opacity',
          isSelected
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none group-hover/ic:opacity-100 group-hover/ic:pointer-events-auto',
        )}
      >
        <NodeRibbon
          tone="section"
          label={nodeLabel}
          canMoveUp={index > 0}
          canMoveDown={index < total - 1}
          labels={ribbonLabels}
          dragHandleProps={{ label: dragLabel, attributes, listeners }}
          onMoveUp={() => onMove(node.id, 'up')}
          onMoveDown={() => onMove(node.id, 'down')}
          onDuplicate={() => onDuplicate(node.id)}
          onDelete={() => onRequestDelete(node.id)}
        />
      </div>

      <div
        style={{
          display: 'grid',
          width: '100%',
          gridTemplateColumns: buildGridTemplate(
            node.columns.map((c) => {
              const cRes = resolveResponsiveProps(
                c.props as unknown as Record<string, unknown>,
                c.responsive,
                device,
              );
              return { width: typeof cRes.width === 'number' ? cRes.width : c.props.width };
            }),
            device,
            resolved.stack_on_mobile !== false,
          ),
          gap: `${gap}px`,
        }}
      >
        {node.columns.map((innerCol) => {
          const icSelected = selectedId === innerCol.id;
          const icResolved = resolveResponsiveProps(
            innerCol.props as unknown as Record<string, unknown>,
            innerCol.responsive,
            device,
          );
          const icHidden = Boolean(innerCol.visibility && innerCol.visibility[device] === false);
          return (
            <div
              key={innerCol.id}
              data-ssp-node-id={innerCol.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(innerCol.id);
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: `${typeof icResolved.gap === 'number' ? icResolved.gap : 4}px`,
                padding: toPaddingCss(icResolved.padding as Partial<SpacingBox> | undefined, 6),
                backgroundColor:
                  typeof icResolved.background_color === 'string' && icResolved.background_color.trim()
                    ? icResolved.background_color
                    : undefined,
                alignItems: getFlexAlign(icResolved.align as 'left' | 'center' | 'right' | undefined),
                justifyContent: getVerticalAlign(
                  icResolved.vertical_align as 'top' | 'center' | 'bottom' | undefined,
                ),
                borderRadius: `${settings.borders.radius}px`,
                minHeight: innerCol.children.length === 0 ? '72px' : undefined,
                minWidth: 0,
                opacity: icHidden ? 0.45 : undefined,
                boxShadow: icSelected
                  ? 'inset 0 0 0 2px var(--editor-select-element)'
                  : 'inset 0 0 0 1px rgba(13,13,13,0.12)',
              }}
            >
              {innerCol.children.length === 0 ? (
                <ColumnChildDropSlot
                  id={`slot:canvas:${sectionId}:${columnId}:${node.id}:${innerCol.id}:0`}
                  sectionId={sectionId}
                  columnId={columnId}
                  innerColumnsId={node.id}
                  innerColumnId={innerCol.id}
                  index={0}
                  document={document}
                  activeDrag={activeDrag}
                  emptyColumn
                />
              ) : (
                <>
                  <ColumnChildDropSlot
                    id={`slot:canvas:${sectionId}:${columnId}:${node.id}:${innerCol.id}:0`}
                    sectionId={sectionId}
                    columnId={columnId}
                    innerColumnsId={node.id}
                    innerColumnId={innerCol.id}
                    index={0}
                    document={document}
                    activeDrag={activeDrag}
                  />
                  {innerCol.children.map((el, elIdx) => (
                    <React.Fragment key={el.id}>
                      <EditableElementItem
                        el={el}
                        label={getElementLabel(el)}
                        index={elIdx}
                        total={innerCol.children.length}
                        isSelected={selectedId === el.id}
                        ctx={ctx}
                        ribbonLabels={ribbonLabels}
                        dragLabel={dragLabel}
                        onSelect={onSelect}
                        onMove={onMove}
                        onDuplicate={onDuplicate}
                        onRequestDelete={onRequestDelete}
                      />
                      <ColumnChildDropSlot
                        id={`slot:canvas:${sectionId}:${columnId}:${node.id}:${innerCol.id}:${elIdx + 1}`}
                        sectionId={sectionId}
                        columnId={columnId}
                        innerColumnsId={node.id}
                        innerColumnId={innerCol.id}
                        index={elIdx + 1}
                        document={document}
                        activeDrag={activeDrag}
                      />
                    </React.Fragment>
                  ))}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EditableSectionItem({
  section,
  document,
  settings,
  device,
  index,
  total,
  selectedId,
  activeDrag,
  ctx,
  ribbonLabels,
  dragLabel,
  sectionLabel,
  innerColumnsLabel,
  getElementLabel,
  onSelect,
  onMove,
  onDuplicate,
  onRequestDelete,
  onSaveSectionAsBlock,
}: {
  section: SectionNode;
  document: PageDocument;
  settings: PageSettings;
  device: DeviceMode;
  index: number;
  total: number;
  selectedId: string | null;
  activeDrag: DragPayload | null;
  ctx: RendererContext;
  ribbonLabels: { moveUp: string; moveDown: string; duplicate: string; delete: string; saveAsBlock?: string };
  dragLabel: string;
  sectionLabel: string;
  innerColumnsLabel: string;
  getElementLabel: (el: ElementNode) => string;
  onSelect: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onDuplicate: (id: string) => void;
  onRequestDelete: (id: string) => void;
  onSaveSectionAsBlock?: (sectionId: string) => void;
}) {
  const isSelected = selectedId === section.id;
  const payload: DragPayload = {
    source: 'canvas',
    nodeId: section.id,
    nodeKind: 'section',
    label: sectionLabel,
  };
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `canvas-drag:${section.id}`,
    data: payload,
  });

  const resolved = resolveResponsiveProps(
    section.props as unknown as Record<string, unknown>,
    section.responsive,
    device,
  );
  const widthMode = resolved.width_mode === 'full' ? 'full' : 'boxed';
  const maxWidth =
    typeof resolved.max_width === 'number' && resolved.max_width > 0
      ? resolved.max_width
      : settings.canvas.max_width;
  const gap = typeof resolved.gap === 'number' ? resolved.gap : 24;
  const bgColor =
    typeof resolved.background_color === 'string' && resolved.background_color.trim()
      ? resolved.background_color
      : undefined;
  const rawBgImage =
    typeof resolved.background_image === 'string' ? resolved.background_image.trim() : '';
  const safeBgImage = rawBgImage ? sanitizeExternalUrl(rawBgImage) : null;
  const borderRadius = typeof resolved.border_radius === 'number' ? resolved.border_radius : 0;
  const borderWidth = typeof resolved.border_width === 'number' ? resolved.border_width : 0;
  const borderColor =
    typeof resolved.border_color === 'string' && resolved.border_color.trim()
      ? resolved.border_color
      : '#DFDFDF';
  const overlay =
    typeof resolved.background_overlay === 'string' && resolved.background_overlay.trim()
      ? resolved.background_overlay
      : undefined;
  const sectionShadow =
    resolved.shadow === 'sm'
      ? '0 1px 3px rgba(0,0,0,0.08)'
      : resolved.shadow === 'md'
        ? '0 6px 18px rgba(0,0,0,0.12)'
        : resolved.shadow === 'lg'
          ? '0 14px 32px rgba(0,0,0,0.16)'
          : undefined;
  const isHiddenOnDevice = Boolean(section.visibility && section.visibility[device] === false);
  const combinedShadow = isSelected
    ? sectionShadow
      ? `inset 0 0 0 2px var(--editor-select-section), ${sectionShadow}`
      : 'inset 0 0 0 2px var(--editor-select-section)'
    : sectionShadow;

  const renderColumn = (col: ColumnNode) => {
    const colSelected = selectedId === col.id;
    const colResolved = resolveResponsiveProps(
      col.props as unknown as Record<string, unknown>,
      col.responsive,
      device,
    );
    const colHidden = Boolean(col.visibility && col.visibility[device] === false);
    return (
      <div
        key={col.id}
        data-ssp-node-id={col.id}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(col.id);
        }}
        className="relative rounded-[4px] transition-shadow cursor-pointer"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: `${typeof colResolved.gap === 'number' ? colResolved.gap : 4}px`,
          padding: toPaddingCss(colResolved.padding as Partial<SpacingBox> | undefined, 8),
          backgroundColor:
            typeof colResolved.background_color === 'string' && colResolved.background_color.trim()
              ? colResolved.background_color
              : undefined,
          alignItems: getFlexAlign(colResolved.align as 'left' | 'center' | 'right' | undefined),
          justifyContent: getVerticalAlign(
            colResolved.vertical_align as 'top' | 'center' | 'bottom' | undefined,
          ),
          minHeight: col.children.length === 0 ? '92px' : undefined,
          minWidth: 0,
          opacity: colHidden ? 0.45 : undefined,
          boxShadow: colSelected
            ? 'inset 0 0 0 2px var(--editor-select-element)'
            : 'inset 0 0 0 1px rgba(13,13,13,0.08)',
        }}
      >
        {col.children.length === 0 ? (
          <ColumnChildDropSlot
            id={`slot:canvas:${section.id}:${col.id}:0`}
            sectionId={section.id}
            columnId={col.id}
            index={0}
            document={document}
            activeDrag={activeDrag}
            emptyColumn
          />
        ) : (
          <>
            <ColumnChildDropSlot
              id={`slot:canvas:${section.id}:${col.id}:0`}
              sectionId={section.id}
              columnId={col.id}
              index={0}
              document={document}
              activeDrag={activeDrag}
            />
            {col.children.map((child, chIdx) => (
              <React.Fragment key={child.id}>
                {isInnerColumnsNode(child) ? (
                  <EditableInnerColumnsItem
                    node={child}
                    sectionId={section.id}
                    columnId={col.id}
                    document={document}
                    settings={settings}
                    device={device}
                    index={chIdx}
                    total={col.children.length}
                    selectedId={selectedId}
                    activeDrag={activeDrag}
                    ctx={ctx}
                    ribbonLabels={ribbonLabels}
                    dragLabel={dragLabel}
                    nodeLabel={innerColumnsLabel}
                    getElementLabel={getElementLabel}
                    onSelect={onSelect}
                    onMove={onMove}
                    onDuplicate={onDuplicate}
                    onRequestDelete={onRequestDelete}
                  />
                ) : (
                  <EditableElementItem
                    el={child}
                    label={getElementLabel(child)}
                    index={chIdx}
                    total={col.children.length}
                    isSelected={selectedId === child.id}
                    ctx={ctx}
                    ribbonLabels={ribbonLabels}
                    dragLabel={dragLabel}
                    onSelect={onSelect}
                    onMove={onMove}
                    onDuplicate={onDuplicate}
                    onRequestDelete={onRequestDelete}
                  />
                )}
                <ColumnChildDropSlot
                  id={`slot:canvas:${section.id}:${col.id}:${chIdx + 1}`}
                  sectionId={section.id}
                  columnId={col.id}
                  index={chIdx + 1}
                  document={document}
                  activeDrag={activeDrag}
                />
              </React.Fragment>
            ))}
          </>
        )}
      </div>
    );
  };

  return (
    <section
      ref={setNodeRef}
      data-ssp-node-id={section.id}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(section.id);
      }}
      className={cn(
        'relative w-full group/sec transition-all cursor-pointer',
        isDragging && 'opacity-35',
        isHiddenOnDevice && !isDragging && 'opacity-45',
        !isSelected && 'hover:ring-1 hover:ring-[var(--editor-select-section)]/60',
      )}
      style={{
        backgroundColor: bgColor,
        backgroundImage: safeBgImage ? `url("${safeBgImage}")` : undefined,
        backgroundSize: safeBgImage ? 'cover' : undefined,
        backgroundPosition: safeBgImage ? 'center' : undefined,
        borderRadius: borderRadius ? `${borderRadius}px` : undefined,
        border: borderWidth ? `${borderWidth}px solid ${borderColor}` : undefined,
        boxShadow: combinedShadow,
      }}
    >
      {overlay && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: overlay,
            borderRadius: borderRadius ? `${borderRadius}px` : undefined,
            pointerEvents: 'none',
          }}
        />
      )}
      <div
        className={cn(
          'absolute top-1.5 right-1.5 transition-opacity z-30',
          isSelected
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none group-hover/sec:opacity-100 group-hover/sec:pointer-events-auto',
        )}
      >
        <NodeRibbon
          tone="section"
          label={sectionLabel}
          canMoveUp={index > 0}
          canMoveDown={index < total - 1}
          labels={ribbonLabels}
          dragHandleProps={{ label: dragLabel, attributes, listeners }}
          onMoveUp={() => onMove(section.id, 'up')}
          onMoveDown={() => onMove(section.id, 'down')}
          onDuplicate={() => onDuplicate(section.id)}
          onSaveAsBlock={
            onSaveSectionAsBlock ? () => onSaveSectionAsBlock(section.id) : undefined
          }
          onDelete={() => onRequestDelete(section.id)}
        />
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: widthMode === 'full' ? '100%' : `${maxWidth}px`,
          marginLeft: 'auto',
          marginRight: 'auto',
          padding: toPaddingCss(resolved.padding as Partial<SpacingBox> | undefined, 16),
          display: 'grid',
          gridTemplateColumns: buildGridTemplate(
            section.columns.map((c) => {
              const cRes = resolveResponsiveProps(
                c.props as unknown as Record<string, unknown>,
                c.responsive,
                device,
              );
              return { width: typeof cRes.width === 'number' ? cRes.width : c.props.width };
            }),
            device,
            resolved.stack_on_mobile !== false,
          ),
          gap: `${gap}px`,
        }}
      >
        {section.columns.map(renderColumn)}
      </div>
    </section>
  );
}

/**
 * Lienzo editable B2.2 + B2.3 (arrastrar y soltar con @dnd-kit).
 * Sigue reutilizando los renderizadores puros de /renderer/registry.tsx.
 */
export function EditableCanvas({
  document,
  settings,
  device,
  locale,
  funnelId,
  refs,
  selectedId,
  activeDrag,
  onSelect,
  onMove,
  onDuplicate,
  onRequestDelete,
  onSaveSectionAsBlock,
}: EditableCanvasProps) {
  const { t } = useApp();

  const ctx: RendererContext = useMemo(
    () => ({
      settings,
      device,
      locale,
      funnelId,
      refs,
      isEditorMode: true,
      labels: {
        unknownNode: t.builder.b21.rendererLabels.unknownNode,
        imagePlaceholder: t.builder.b21.rendererLabels.imagePlaceholder,
        unsafeUrlBlocked: t.builder.b21.rendererLabels.unsafeUrlBlocked,
      },
      onButtonClick: () => undefined,
    }),
    [settings, device, locale, funnelId, refs, t],
  );

  const getElementLabel = (el: ElementNode): string => {
    const labels = t.builder.b24.elementLabels;
    const base =
      labels[el.type as keyof typeof labels] ??
      el.type;
    if (el.type === 'heading') {
      const lvl =
        el.props.level === 1 ||
        el.props.level === 2 ||
        el.props.level === 3 ||
        el.props.level === 4
          ? el.props.level
          : 2;
      return `${base} H${lvl}`;
    }
    return base;
  };

  const safeBgImage = settings.background.image
    ? sanitizeExternalUrl(settings.background.image)
    : null;

  return (
    <div
      data-ssp-editable-canvas="v1"
      style={{
        width: '100%',
        minHeight: '320px',
        colorScheme: 'light',
        backgroundColor: settings.background.color || '#FFFFFF',
        backgroundImage: safeBgImage ? `url("${safeBgImage}")` : undefined,
        backgroundSize: safeBgImage ? 'cover' : undefined,
        backgroundPosition: safeBgImage ? 'center' : undefined,
        color: settings.colors.text || '#0D0D0D',
        fontFamily:
          'var(--font-inter), "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      }}
    >
      {document.sections.length === 0 ? (
        <div className="p-6">
          <SectionDropSlot
            id="slot:canvas:section:0"
            index={0}
            document={document}
            activeDrag={activeDrag}
            emptyPage
          />
        </div>
      ) : (
        <div className="flex flex-col pt-3 pb-6">
          <SectionDropSlot
            id="slot:canvas:section:0"
            index={0}
            document={document}
            activeDrag={activeDrag}
          />
          {document.sections.map((section, idx) => (
            <React.Fragment key={section.id}>
              <EditableSectionItem
                section={section}
                document={document}
                settings={settings}
                device={device}
                index={idx}
                total={document.sections.length}
                selectedId={selectedId}
                activeDrag={activeDrag}
                ctx={ctx}
                ribbonLabels={{
                  ...t.builder.b22.ribbon,
                  saveAsBlock: t.builder.b3.saveSectionAsBlock,
                }}
                dragLabel={t.builder.b23.dragHandle}
                sectionLabel={`${t.builder.b22.nodeNames.section} ${idx + 1}`}
                innerColumnsLabel={t.builder.b22.nodeNames.inner_columns}
                getElementLabel={getElementLabel}
                onSelect={onSelect}
                onMove={onMove}
                onDuplicate={onDuplicate}
                onRequestDelete={onRequestDelete}
                onSaveSectionAsBlock={onSaveSectionAsBlock}
              />
              <SectionDropSlot
                id={`slot:canvas:section:${idx + 1}`}
                index={idx + 1}
                document={document}
                activeDrag={activeDrag}
              />
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
