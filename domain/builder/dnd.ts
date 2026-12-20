import {
  isInnerColumnsNode,
  type ColumnChildNode,
  type ColumnCount,
  type ElementNode,
  type PageDocument,
  type SectionNode,
} from './schema';
import {
  createBaseElement,
  createInnerColumnsNode,
  createSectionNode,
  locateNode,
} from './operations';

import type { CatalogElementType } from './catalog';

export type CatalogItemKind = 'section' | 'inner_columns' | 'element';
export type BaseElementType = CatalogElementType;

export type DragPayload =
  | {
      source: 'catalog';
      itemKind: 'section';
      columns: ColumnCount;
      label: string;
    }
  | {
      source: 'catalog';
      itemKind: 'inner_columns';
      columns: ColumnCount;
      label: string;
    }
  | {
      source: 'catalog';
      itemKind: 'element';
      elementType: BaseElementType;
      label: string;
    }
  | {
      source: 'canvas' | 'tree';
      nodeId: string;
      nodeKind: 'section' | 'inner_columns' | 'element';
      elementType?: string;
      label: string;
    };

export type DropTarget =
  | {
      kind: 'section_slot';
      index: number;
    }
  | {
      kind: 'column_slot';
      sectionId: string;
      columnId: string;
      innerColumnsId?: string;
      innerColumnId?: string;
      index: number;
    };

export function getDraggedKind(
  payload: DragPayload,
): 'section' | 'inner_columns' | 'element' {
  return payload.source === 'catalog' ? payload.itemKind : payload.nodeKind;
}

/**
 * Validación de destinos permitidos (Anexo C §10.3 y §10.5):
 * - Sección -> solo entre secciones (a nivel de página).
 * - Columnas internas -> solo dentro de una columna de sección (1 nivel máximo).
 * - Elemento -> solo dentro de una columna o columna interna.
 * - Impide ciclos y destinos redundantes (soltar exactamente en su misma posición).
 */
export function isDropValid(
  doc: PageDocument,
  payload: DragPayload | null,
  target: DropTarget | null,
): boolean {
  if (!payload || !target) return false;

  const draggedKind = getDraggedKind(payload);

  if (draggedKind === 'section') {
    if (target.kind !== 'section_slot') return false;
    if (payload.source !== 'catalog') {
      const loc = locateNode(doc, payload.nodeId);
      if (!loc || loc.kind !== 'section') return false;
      if (target.index === loc.index || target.index === loc.index + 1) {
        return false;
      }
    }
    return true;
  }

  // Elementos y columnas internas solo pueden soltarse dentro de columnas
  if (target.kind !== 'column_slot') return false;

  // Columnas internas: un solo nivel (nunca dentro de otra inner_column)
  if (draggedKind === 'inner_columns' && target.innerColumnsId) {
    return false;
  }

  if (payload.source !== 'catalog') {
    const loc = locateNode(doc, payload.nodeId);
    if (!loc) return false;

    // Evitar mover dentro del mismo nodo o sus descendientes
    if (draggedKind === 'inner_columns' && target.innerColumnsId === payload.nodeId) {
      return false;
    }

    const sameContainer =
      loc.sectionId === target.sectionId &&
      loc.columnId === target.columnId &&
      (loc.innerColumnsId ?? undefined) === target.innerColumnsId &&
      (loc.innerColumnId ?? undefined) === target.innerColumnId;

    if (sameContainer && (target.index === loc.index || target.index === loc.index + 1)) {
      return false;
    }
  }

  return true;
}

function removeSection(
  sections: SectionNode[],
  sectionId: string,
): { sections: SectionNode[]; removed: SectionNode | null; removedIndex: number } {
  const idx = sections.findIndex((s) => s.id === sectionId);
  if (idx === -1) return { sections, removed: null, removedIndex: -1 };
  const next = [...sections];
  const [removed] = next.splice(idx, 1);
  return { sections: next, removed, removedIndex: idx };
}

function removeColumnChild(
  doc: PageDocument,
  nodeId: string,
): {
  document: PageDocument;
  removed: ColumnChildNode | null;
  removedFrom: {
    sectionId: string;
    columnId: string;
    innerColumnsId?: string;
    innerColumnId?: string;
    index: number;
  } | null;
} {
  const loc = locateNode(doc, nodeId);
  if (!loc || (loc.kind !== 'element' && loc.kind !== 'inner_columns')) {
    return { document: doc, removed: null, removedFrom: null };
  }

  let removed: ColumnChildNode | null = null;

  const sections = doc.sections.map((section) => {
    if (section.id !== loc.sectionId) return section;
    return {
      ...section,
      columns: section.columns.map((col) => {
        if (col.id !== loc.columnId) return col;
        if (loc.innerColumnsId && loc.innerColumnId) {
          return {
            ...col,
            children: col.children.map((child) => {
              if (!isInnerColumnsNode(child) || child.id !== loc.innerColumnsId) {
                return child;
              }
              return {
                ...child,
                columns: child.columns.map((innerCol) => {
                  if (innerCol.id !== loc.innerColumnId) return innerCol;
                  const next = [...innerCol.children];
                  const [picked] = next.splice(loc.index, 1);
                  removed = picked ?? null;
                  return { ...innerCol, children: next };
                }),
              };
            }),
          };
        }
        const next = [...col.children];
        const [picked] = next.splice(loc.index, 1);
        removed = picked ?? null;
        return { ...col, children: next };
      }),
    };
  });

  return {
    document: { ...doc, sections },
    removed,
    removedFrom: {
      sectionId: loc.sectionId,
      columnId: loc.columnId ?? '',
      innerColumnsId: loc.innerColumnsId ?? undefined,
      innerColumnId: loc.innerColumnId ?? undefined,
      index: loc.index,
    },
  };
}

function insertColumnChild(
  doc: PageDocument,
  target: Extract<DropTarget, { kind: 'column_slot' }>,
  node: ColumnChildNode,
): PageDocument {
  return {
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.id !== target.sectionId) return section;
      return {
        ...section,
        columns: section.columns.map((col) => {
          if (col.id !== target.columnId) return col;
          if (target.innerColumnsId && target.innerColumnId) {
            // Solo elementos pueden insertarse en columnas internas
            if (isInnerColumnsNode(node)) return col;
            return {
              ...col,
              children: col.children.map((child) => {
                if (!isInnerColumnsNode(child) || child.id !== target.innerColumnsId) {
                  return child;
                }
                return {
                  ...child,
                  columns: child.columns.map((innerCol) => {
                    if (innerCol.id !== target.innerColumnId) return innerCol;
                    const next = [...innerCol.children];
                    const clamped = Math.max(0, Math.min(target.index, next.length));
                    next.splice(clamped, 0, node as ElementNode);
                    return { ...innerCol, children: next };
                  }),
                };
              }),
            };
          }
          const next = [...col.children];
          const clamped = Math.max(0, Math.min(target.index, next.length));
          next.splice(clamped, 0, node);
          return { ...col, children: next };
        }),
      };
    }),
  };
}

/**
 * Aplica de forma inmutable una operación de soltado (catálogo -> lienzo o movimiento existente).
 * Conserva todas las propiedades e IDs al mover y asigna IDs nuevos al crear desde catálogo.
 */
export function applyDropOperation(
  doc: PageDocument,
  payload: DragPayload,
  target: DropTarget,
  locale: 'es' | 'en',
): { document: PageDocument; activeNodeId: string | null; changed: boolean } {
  if (!isDropValid(doc, payload, target)) {
    return { document: doc, activeNodeId: null, changed: false };
  }

  // Caso 1: Sección
  if (target.kind === 'section_slot') {
    if (payload.source === 'catalog' && payload.itemKind === 'section') {
      const created = createSectionNode(payload.columns);
      const nextSections = [...doc.sections];
      const clamped = Math.max(0, Math.min(target.index, nextSections.length));
      nextSections.splice(clamped, 0, created);
      return {
        document: { ...doc, sections: nextSections },
        activeNodeId: created.id,
        changed: true,
      };
    }

    if (payload.source !== 'catalog' && payload.nodeKind === 'section') {
      const { sections, removed, removedIndex } = removeSection(
        doc.sections,
        payload.nodeId,
      );
      if (!removed) return { document: doc, activeNodeId: null, changed: false };
      const adjustedIndex =
        removedIndex < target.index ? target.index - 1 : target.index;
      const clamped = Math.max(0, Math.min(adjustedIndex, sections.length));
      sections.splice(clamped, 0, removed);
      return {
        document: { ...doc, sections },
        activeNodeId: removed.id,
        changed: true,
      };
    }

    return { document: doc, activeNodeId: null, changed: false };
  }

  // Caso 2: Columnas internas o Elemento dentro de una columna
  if (payload.source === 'catalog') {
    if (payload.itemKind === 'inner_columns') {
      const created = createInnerColumnsNode(payload.columns);
      return {
        document: insertColumnChild(doc, target, created),
        activeNodeId: created.id,
        changed: true,
      };
    }
    if (payload.itemKind === 'element') {
      const created = createBaseElement(payload.elementType, locale);
      return {
        document: insertColumnChild(doc, target, created),
        activeNodeId: created.id,
        changed: true,
      };
    }
    return { document: doc, activeNodeId: null, changed: false };
  }

  // Mover nodo existente conservando ID y todas sus propiedades
  const { document: withoutNode, removed, removedFrom } = removeColumnChild(
    doc,
    payload.nodeId,
  );
  if (!removed || !removedFrom) {
    return { document: doc, activeNodeId: null, changed: false };
  }

  const sameContainer =
    removedFrom.sectionId === target.sectionId &&
    removedFrom.columnId === target.columnId &&
    removedFrom.innerColumnsId === target.innerColumnsId &&
    removedFrom.innerColumnId === target.innerColumnId;

  const adjustedTarget: Extract<DropTarget, { kind: 'column_slot' }> =
    sameContainer && removedFrom.index < target.index
      ? { ...target, index: target.index - 1 }
      : target;

  return {
    document: insertColumnChild(withoutNode, adjustedTarget, removed),
    activeNodeId: removed.id,
    changed: true,
  };
}
