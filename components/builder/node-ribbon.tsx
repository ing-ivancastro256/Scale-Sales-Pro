'use client';

import React from 'react';
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core';
import { ArrowDown, ArrowUp, BookmarkPlus, Copy, GripVertical, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NodeRibbonProps {
  tone: 'section' | 'element';
  label: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  labels: {
    moveUp: string;
    moveDown: string;
    duplicate: string;
    delete: string;
    saveAsBlock?: string;
  };
  dragHandleProps?: {
    label: string;
    attributes: DraggableAttributes;
    listeners: DraggableSyntheticListeners;
  };
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onSaveAsBlock?: () => void;
  onDelete: () => void;
  positionClass?: string;
}

/**
 * Ribbon flotante del editor (Anexo C §3 y Anexo B tokens --editor-select-*).
 * Referencia visual azul (info) para elementos y naranja (warning) para secciones.
 * Nunca se renderiza en la vista previa ni en la página pública.
 */
export function NodeRibbon({
  tone,
  label,
  canMoveUp,
  canMoveDown,
  labels,
  dragHandleProps,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onSaveAsBlock,
  onDelete,
  positionClass,
}: NodeRibbonProps) {
  const isSection = tone === 'section';

  const stop = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <div
      data-ssp-editor-chrome="true"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-[6px] px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-sm select-none whitespace-nowrap z-20',
        positionClass,
      )}
      style={{
        backgroundColor: isSection
          ? 'var(--editor-select-section)'
          : 'var(--editor-select-element)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {dragHandleProps && (
        <button
          type="button"
          title={dragHandleProps.label}
          aria-label={dragHandleProps.label}
          onClick={(e) => e.stopPropagation()}
          className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-white/20 cursor-grab active:cursor-grabbing touch-none shrink-0"
          {...dragHandleProps.attributes}
          {...dragHandleProps.listeners}
        >
          <GripVertical className="h-3 w-3" strokeWidth={2} />
        </button>
      )}
      <span className="px-1 max-w-[140px] truncate">{label}</span>
      <span className="h-3 w-px bg-white/30 mx-0.5" aria-hidden="true" />
      <button
        type="button"
        disabled={!canMoveUp}
        onClick={stop(onMoveUp)}
        title={labels.moveUp}
        aria-label={labels.moveUp}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
      >
        <ArrowUp className="h-3 w-3" strokeWidth={2} />
      </button>
      <button
        type="button"
        disabled={!canMoveDown}
        onClick={stop(onMoveDown)}
        title={labels.moveDown}
        aria-label={labels.moveDown}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
      >
        <ArrowDown className="h-3 w-3" strokeWidth={2} />
      </button>
      {onSaveAsBlock && (
        <button
          type="button"
          onClick={stop(onSaveAsBlock)}
          title={labels.saveAsBlock ?? labels.duplicate}
          aria-label={labels.saveAsBlock ?? labels.duplicate}
          className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-white/20 cursor-pointer"
        >
          <BookmarkPlus className="h-3 w-3" strokeWidth={2} />
        </button>
      )}
      <button
        type="button"
        onClick={stop(onDuplicate)}
        title={labels.duplicate}
        aria-label={labels.duplicate}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-white/20 cursor-pointer"
      >
        <Copy className="h-3 w-3" strokeWidth={2} />
      </button>
      <button
        type="button"
        onClick={stop(onDelete)}
        title={labels.delete}
        aria-label={labels.delete}
        className="h-5 w-5 inline-flex items-center justify-center rounded hover:bg-white/25 cursor-pointer"
      >
        <Trash2 className="h-3 w-3" strokeWidth={2} />
      </button>
    </div>
  );
}
