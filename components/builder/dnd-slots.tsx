'use client';

import React from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  isDropValid,
  getDraggedKind,
  type DragPayload,
  type DropTarget,
} from '@/domain/builder/dnd';
import type { PageDocument } from '@/domain/builder/schema';
import { useApp } from '@/components/providers/app-providers';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

interface SectionDropSlotProps {
  id: string;
  index: number;
  document: PageDocument;
  activeDrag: DragPayload | null;
  emptyPage?: boolean;
}

/**
 * Línea guía entre secciones (Anexo C §10.2).
 * Solo se activa al arrastrar una sección (naranja / --editor-select-section) con texto «Soltar aquí».
 */
export function SectionDropSlot({
  id,
  index,
  document,
  activeDrag,
  emptyPage = false,
}: SectionDropSlotProps) {
  const { t } = useApp();
  const target: DropTarget = { kind: 'section_slot', index };
  const isValid = isDropValid(document, activeDrag, target);
  const { isOver, setNodeRef } = useDroppable({
    id,
    data: target,
    disabled: !isValid,
  });

  const isSectionDrag = activeDrag !== null && getDraggedKind(activeDrag) === 'section';

  if (emptyPage) {
    return (
      <div
        ref={setNodeRef}
        data-ssp-editor-chrome="true"
        className={cn(
          'w-full min-h-[260px] rounded-[var(--radius-card)] border-2 border-dashed flex flex-col items-center justify-center gap-2 px-6 py-12 text-center transition-colors',
          isOver && isValid
            ? 'border-[var(--editor-select-section)] bg-[var(--warning-bg)]'
            : isSectionDrag && isValid
              ? 'border-[var(--editor-select-section)]/60 bg-[var(--warning-bg)]/40'
              : 'border-black/15 bg-transparent',
        )}
      >
        {isOver && isValid ? (
          <span
            className="inline-flex items-center rounded-full px-3 py-1 text-[12px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: 'var(--editor-select-section)' }}
          >
            {t.builder.b23.dropSectionHere}
          </span>
        ) : (
          <>
            <p className="text-[16px] font-semibold text-[#0D0D0D]">
              {t.builder.b22.emptyCanvasTitle}
            </p>
            <p className="text-[13px] text-[#5D5D5D] max-w-sm">
              {isSectionDrag ? t.builder.b23.emptyDropZoneHint : t.builder.b22.emptyCanvasBody}
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      data-ssp-editor-chrome="true"
      className={cn(
        'relative w-full transition-all flex items-center justify-center z-20',
        isSectionDrag && isValid ? 'h-5' : 'h-1.5',
      )}
    >
      {(isOver || (isSectionDrag && isValid)) && (
        <div
          className={cn(
            'w-full transition-all rounded-full',
            isOver && isValid ? 'h-[3px] opacity-100' : 'h-[2px] opacity-30',
          )}
          style={{ backgroundColor: 'var(--editor-select-section)' }}
        />
      )}
      {isOver && isValid && (
        <span
          className="absolute inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm whitespace-nowrap pointer-events-none"
          style={{ backgroundColor: 'var(--editor-select-section)' }}
        >
          {t.builder.b23.dropSectionHere}
        </span>
      )}
    </div>
  );
}

interface ColumnChildDropSlotProps {
  id: string;
  sectionId: string;
  columnId: string;
  innerColumnsId?: string;
  innerColumnId?: string;
  index: number;
  document: PageDocument;
  activeDrag: DragPayload | null;
  emptyColumn?: boolean;
  compactTree?: boolean;
}

/**
 * Línea guía dentro de columnas / columnas internas (Anexo C §10.2).
 * Solo se activa con elementos o columnas internas (azul / --editor-select-element)
 * con texto «Insertar [nombre] aquí».
 */
export function ColumnChildDropSlot({
  id,
  sectionId,
  columnId,
  innerColumnsId,
  innerColumnId,
  index,
  document,
  activeDrag,
  emptyColumn = false,
  compactTree = false,
}: ColumnChildDropSlotProps) {
  const { t } = useApp();
  const target: DropTarget = {
    kind: 'column_slot',
    sectionId,
    columnId,
    innerColumnsId,
    innerColumnId,
    index,
  };
  const isValid = isDropValid(document, activeDrag, target);
  const { isOver, setNodeRef } = useDroppable({
    id,
    data: target,
    disabled: !isValid,
  });

  const isChildDrag =
    activeDrag !== null && getDraggedKind(activeDrag) !== 'section';
  const guideLabel = activeDrag
    ? formatMessage(t.builder.b23.insertElementHere, { name: activeDrag.label })
    : '';

  if (emptyColumn) {
    return (
      <div
        ref={setNodeRef}
        data-ssp-editor-chrome="true"
        className={cn(
          'flex-1 w-full flex items-center justify-center rounded border border-dashed px-3 py-5 text-[12px] text-center transition-colors min-h-[68px]',
          isOver && isValid
            ? 'border-[var(--editor-select-element)] bg-[var(--info-bg)]'
            : isChildDrag && isValid
              ? 'border-[var(--editor-select-element)]/60 bg-[var(--info-bg)]/40 text-[#0169CC]'
              : 'border-black/15 text-[#5D5D5D]',
        )}
      >
        {isOver && isValid ? (
          <span
            className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: 'var(--editor-select-element)' }}
          >
            {guideLabel}
          </span>
        ) : isChildDrag && isValid ? (
          <span className="font-medium text-[11px]">{guideLabel}</span>
        ) : (
          t.builder.b22.emptyColumnHint
        )}
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      data-ssp-editor-chrome="true"
      className={cn(
        'relative w-full transition-all flex items-center justify-center z-20',
        isChildDrag && isValid
          ? compactTree
            ? 'h-3.5'
            : 'h-4'
          : compactTree
            ? 'h-0.5'
            : 'h-1',
      )}
    >
      {(isOver || (isChildDrag && isValid)) && (
        <div
          className={cn(
            'w-full rounded-full transition-all',
            isOver && isValid ? 'h-[3px] opacity-100' : 'h-[2px] opacity-25',
          )}
          style={{ backgroundColor: 'var(--editor-select-element)' }}
        />
      )}
      {isOver && isValid && (
        <span
          className="absolute inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-sm whitespace-nowrap pointer-events-none"
          style={{ backgroundColor: 'var(--editor-select-element)' }}
        >
          {guideLabel}
        </span>
      )}
    </div>
  );
}

interface CatalogDraggableItemProps {
  id: string;
  payload: DragPayload;
  onClick: () => void;
  className?: string;
  title?: string;
  children: React.ReactNode;
}

/**
 * Elemento del catálogo que soporta clic para insertar (B2.2) Y arrastre al lienzo (B2.3).
 */
export function CatalogDraggableItem({
  id,
  payload,
  onClick,
  className,
  title,
  children,
}: CatalogDraggableItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id,
    data: payload,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onClick}
      title={title}
      className={cn(
        className,
        'touch-none select-none cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-45',
      )}
      {...attributes}
      {...listeners}
    >
      {children}
    </button>
  );
}
