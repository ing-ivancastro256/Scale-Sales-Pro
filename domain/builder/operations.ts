import { generateId } from '@/domain/ids';
import {
  isInnerColumnsNode,
  type ColumnCount,
  type ColumnNode,
  type ElementNode,
  type InnerColumnNode,
  type InnerColumnsNode,
  type PageDocument,
  type SectionNode,
  type VisibilityConfig,
} from './schema';
import { createCatalogElement, type CatalogElementType } from './catalog';

export type NodeKind =
  | 'section'
  | 'column'
  | 'inner_columns'
  | 'inner_column'
  | 'element';

export type AnyBuilderNode =
  | SectionNode
  | ColumnNode
  | InnerColumnsNode
  | InnerColumnNode
  | ElementNode;

export interface NodeBreadcrumbItem {
  id: string;
  kind: NodeKind;
  type: string;
}

export interface NodeLocation {
  id: string;
  kind: NodeKind;
  parentId: string | null;
  sectionId: string;
  columnId: string | null;
  innerColumnsId: string | null;
  innerColumnId: string | null;
  index: number;
  siblingCount: number;
  node: AnyBuilderNode;
  breadcrumb: NodeBreadcrumbItem[];
}

export interface DocumentNodeStats {
  sections: number;
  columns: number;
  elements: number;
}

export function canReorderOrDelete(kind: NodeKind): boolean {
  return kind === 'section' || kind === 'inner_columns' || kind === 'element';
}

export function locateNode(doc: PageDocument, targetId: string): NodeLocation | null {
  for (let sIdx = 0; sIdx < doc.sections.length; sIdx += 1) {
    const section = doc.sections[sIdx];
    const secCrumb: NodeBreadcrumbItem = {
      id: section.id,
      kind: 'section',
      type: 'section',
    };

    if (section.id === targetId) {
      return {
        id: section.id,
        kind: 'section',
        parentId: null,
        sectionId: section.id,
        columnId: null,
        innerColumnsId: null,
        innerColumnId: null,
        index: sIdx,
        siblingCount: doc.sections.length,
        node: section,
        breadcrumb: [secCrumb],
      };
    }

    for (let cIdx = 0; cIdx < section.columns.length; cIdx += 1) {
      const col = section.columns[cIdx];
      const colCrumb: NodeBreadcrumbItem = {
        id: col.id,
        kind: 'column',
        type: 'column',
      };

      if (col.id === targetId) {
        return {
          id: col.id,
          kind: 'column',
          parentId: section.id,
          sectionId: section.id,
          columnId: col.id,
          innerColumnsId: null,
          innerColumnId: null,
          index: cIdx,
          siblingCount: section.columns.length,
          node: col,
          breadcrumb: [secCrumb, colCrumb],
        };
      }

      for (let chIdx = 0; chIdx < col.children.length; chIdx += 1) {
        const child = col.children[chIdx];
        if (isInnerColumnsNode(child)) {
          const icCrumb: NodeBreadcrumbItem = {
            id: child.id,
            kind: 'inner_columns',
            type: 'inner_columns',
          };

          if (child.id === targetId) {
            return {
              id: child.id,
              kind: 'inner_columns',
              parentId: col.id,
              sectionId: section.id,
              columnId: col.id,
              innerColumnsId: child.id,
              innerColumnId: null,
              index: chIdx,
              siblingCount: col.children.length,
              node: child,
              breadcrumb: [secCrumb, colCrumb, icCrumb],
            };
          }

          for (let icolIdx = 0; icolIdx < child.columns.length; icolIdx += 1) {
            const innerCol = child.columns[icolIdx];
            const icolCrumb: NodeBreadcrumbItem = {
              id: innerCol.id,
              kind: 'inner_column',
              type: 'column',
            };

            if (innerCol.id === targetId) {
              return {
                id: innerCol.id,
                kind: 'inner_column',
                parentId: child.id,
                sectionId: section.id,
                columnId: col.id,
                innerColumnsId: child.id,
                innerColumnId: innerCol.id,
                index: icolIdx,
                siblingCount: child.columns.length,
                node: innerCol,
                breadcrumb: [secCrumb, colCrumb, icCrumb, icolCrumb],
              };
            }

            for (let elIdx = 0; elIdx < innerCol.children.length; elIdx += 1) {
              const el = innerCol.children[elIdx];
              if (el.id === targetId) {
                return {
                  id: el.id,
                  kind: 'element',
                  parentId: innerCol.id,
                  sectionId: section.id,
                  columnId: col.id,
                  innerColumnsId: child.id,
                  innerColumnId: innerCol.id,
                  index: elIdx,
                  siblingCount: innerCol.children.length,
                  node: el,
                  breadcrumb: [
                    secCrumb,
                    colCrumb,
                    icCrumb,
                    icolCrumb,
                    { id: el.id, kind: 'element', type: el.type },
                  ],
                };
              }
            }
          }
        } else if (child.id === targetId) {
          return {
            id: child.id,
            kind: 'element',
            parentId: col.id,
            sectionId: section.id,
            columnId: col.id,
            innerColumnsId: null,
            innerColumnId: null,
            index: chIdx,
            siblingCount: col.children.length,
            node: child,
            breadcrumb: [
              secCrumb,
              colCrumb,
              { id: child.id, kind: 'element', type: child.type },
            ],
          };
        }
      }
    }
  }
  return null;
}

function makeShortId(prefix: string): string {
  return `${prefix}_${generateId().replace(/-/g, '').slice(0, 8)}`;
}

function cloneProps<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function cloneElementWithNewId(el: ElementNode): ElementNode {
  return {
    ...el,
    id: makeShortId('el'),
    props: cloneProps(el.props),
    responsive: el.responsive ? cloneProps(el.responsive) : undefined,
    visibility: el.visibility ? { ...el.visibility } : undefined,
  };
}

export function cloneInnerColumnWithNewIds(col: InnerColumnNode): InnerColumnNode {
  return {
    ...col,
    id: makeShortId('icol'),
    props: cloneProps(col.props),
    visibility: col.visibility ? { ...col.visibility } : undefined,
    children: col.children.map(cloneElementWithNewId),
  };
}

export function cloneInnerColumnsWithNewIds(node: InnerColumnsNode): InnerColumnsNode {
  return {
    ...node,
    id: makeShortId('ic'),
    props: cloneProps(node.props),
    responsive: node.responsive ? cloneProps(node.responsive) : undefined,
    visibility: node.visibility ? { ...node.visibility } : undefined,
    columns: node.columns.map(cloneInnerColumnWithNewIds),
  };
}

export function cloneColumnWithNewIds(col: ColumnNode): ColumnNode {
  return {
    ...col,
    id: makeShortId('col'),
    props: cloneProps(col.props),
    visibility: col.visibility ? { ...col.visibility } : undefined,
    children: col.children.map((child) =>
      isInnerColumnsNode(child)
        ? cloneInnerColumnsWithNewIds(child)
        : cloneElementWithNewId(child),
    ),
  };
}

export function cloneSectionWithNewIds(section: SectionNode): SectionNode {
  return {
    ...section,
    id: makeShortId('sec'),
    props: cloneProps(section.props),
    responsive: section.responsive ? cloneProps(section.responsive) : undefined,
    visibility: section.visibility ? { ...section.visibility } : undefined,
    columns: section.columns.map(cloneColumnWithNewIds),
  };
}

export function createSectionNode(columns: ColumnCount): SectionNode {
  const width = Number((100 / columns).toFixed(2));
  return {
    id: makeShortId('sec'),
    type: 'section',
    props: {
      columns,
      width_mode: 'boxed',
      max_width: 1040,
      gap: 24,
      padding: { top: 40, right: 24, bottom: 40, left: 24 },
      background_color: '#FFFFFF',
    },
    responsive: {},
    columns: Array.from({ length: columns }, () => ({
      id: makeShortId('col'),
      type: 'column',
      props: {
        width,
        gap: 16,
        align: 'left',
      },
      children: [],
    })),
  };
}

export function createInnerColumnsNode(columns: ColumnCount): InnerColumnsNode {
  const width = Number((100 / columns).toFixed(2));
  return {
    id: makeShortId('ic'),
    type: 'inner_columns',
    props: {
      columns,
      gap: 16,
      padding: { top: 8, right: 8, bottom: 8, left: 8 },
    },
    responsive: {},
    columns: Array.from({ length: columns }, () => ({
      id: makeShortId('icol'),
      type: 'column',
      props: {
        width,
        gap: 12,
        align: 'left',
      },
      children: [],
    })),
  };
}

export function createBaseElement(
  type: CatalogElementType,
  locale: 'es' | 'en',
): ElementNode {
  return createCatalogElement(type, locale);
}

function updateArrayWith<T>(
  list: T[],
  updater: (items: T[]) => T[],
): T[] {
  return updater([...list]);
}

/**
 * Duplica una sección, columnas internas o elemento justo debajo del original,
 * asignando IDs nuevos a todo el subárbol copiado (Anexo C §3, §10.4, criterio #24).
 */
export function duplicateNode(
  doc: PageDocument,
  targetId: string,
): { document: PageDocument; duplicatedId: string | null } {
  const loc = locateNode(doc, targetId);
  if (!loc || !canReorderOrDelete(loc.kind)) {
    return { document: doc, duplicatedId: null };
  }

  let duplicatedId: string | null = null;

  if (loc.kind === 'section') {
    const sections = updateArrayWith(doc.sections, (items) => {
      const clone = cloneSectionWithNewIds(items[loc.index]);
      duplicatedId = clone.id;
      items.splice(loc.index + 1, 0, clone);
      return items;
    });
    return { document: { ...doc, sections }, duplicatedId };
  }

  const sections = doc.sections.map((section) => {
    if (section.id !== loc.sectionId) return section;
    return {
      ...section,
      columns: section.columns.map((col) => {
        if (col.id !== loc.columnId) return col;
        if (loc.innerColumnId && loc.innerColumnsId) {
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
                  return {
                    ...innerCol,
                    children: updateArrayWith(innerCol.children, (items) => {
                      const clone = cloneElementWithNewId(items[loc.index]);
                      duplicatedId = clone.id;
                      items.splice(loc.index + 1, 0, clone);
                      return items;
                    }),
                  };
                }),
              };
            }),
          };
        }
        return {
          ...col,
          children: updateArrayWith(col.children, (items) => {
            const orig = items[loc.index];
            const clone = isInnerColumnsNode(orig)
              ? cloneInnerColumnsWithNewIds(orig)
              : cloneElementWithNewId(orig);
            duplicatedId = clone.id;
            items.splice(loc.index + 1, 0, clone);
            return items;
          }),
        };
      }),
    };
  });

  return { document: { ...doc, sections }, duplicatedId };
}

/**
 * Elimina una sección, columnas internas o elemento sin dejar contenedores huérfanos.
 */
export function deleteNode(
  doc: PageDocument,
  targetId: string,
): { document: PageDocument; nextSelectedId: string | null } {
  const loc = locateNode(doc, targetId);
  if (!loc || !canReorderOrDelete(loc.kind)) {
    return { document: doc, nextSelectedId: targetId };
  }

  let nextSelectedId: string | null = null;

  if (loc.kind === 'section') {
    const sections = doc.sections.filter((s) => s.id !== targetId);
    const neighbor = sections[loc.index] ?? sections[loc.index - 1] ?? null;
    nextSelectedId = neighbor?.id ?? null;
    return { document: { ...doc, sections }, nextSelectedId };
  }

  const sections = doc.sections.map((section) => {
    if (section.id !== loc.sectionId) return section;
    return {
      ...section,
      columns: section.columns.map((col) => {
        if (col.id !== loc.columnId) return col;
        if (loc.innerColumnId && loc.innerColumnsId) {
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
                  const next = innerCol.children.filter((el) => el.id !== targetId);
                  nextSelectedId =
                    next[loc.index]?.id ?? next[loc.index - 1]?.id ?? innerCol.id;
                  return { ...innerCol, children: next };
                }),
              };
            }),
          };
        }
        const next = col.children.filter((c) => c.id !== targetId);
        nextSelectedId = next[loc.index]?.id ?? next[loc.index - 1]?.id ?? col.id;
        return { ...col, children: next };
      }),
    };
  });

  return { document: { ...doc, sections }, nextSelectedId };
}

/**
 * Mueve una sección, columnas internas o elemento arriba/abajo entre sus hermanos.
 */
export function moveNode(
  doc: PageDocument,
  targetId: string,
  direction: 'up' | 'down',
): PageDocument {
  const loc = locateNode(doc, targetId);
  if (!loc || !canReorderOrDelete(loc.kind)) return doc;

  const swapIndex = direction === 'up' ? loc.index - 1 : loc.index + 1;
  if (swapIndex < 0 || swapIndex >= loc.siblingCount) return doc;

  const swap = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    const tmp = copy[loc.index];
    copy[loc.index] = copy[swapIndex];
    copy[swapIndex] = tmp;
    return copy;
  };

  if (loc.kind === 'section') {
    return { ...doc, sections: swap(doc.sections) };
  }

  return {
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.id !== loc.sectionId) return section;
      return {
        ...section,
        columns: section.columns.map((col) => {
          if (col.id !== loc.columnId) return col;
          if (loc.innerColumnId && loc.innerColumnsId) {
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
                    return { ...innerCol, children: swap(innerCol.children) };
                  }),
                };
              }),
            };
          }
          return { ...col, children: swap(col.children) };
        }),
      };
    }),
  };
}

/**
 * Clic en una sección del catálogo: se agrega siempre al final de la página (Anexo C §10.1).
 */
export function insertSectionAtEnd(
  doc: PageDocument,
  columns: ColumnCount,
): { document: PageDocument; insertedId: string } {
  const section = createSectionNode(columns);
  return {
    document: { ...doc, sections: [...doc.sections, section] },
    insertedId: section.id,
  };
}

/**
 * Clic en columnas internas: un solo nivel dentro de una columna de sección (Anexo C §2 y §10.3).
 */
export function insertInnerColumnsIntoSelection(
  doc: PageDocument,
  selectedId: string | null,
  columns: ColumnCount,
): { document: PageDocument; insertedId: string } {
  const inner = createInnerColumnsNode(columns);
  let targetDoc = doc;

  if (targetDoc.sections.length === 0) {
    const newSec = createSectionNode(1);
    targetDoc = { ...targetDoc, sections: [newSec] };
  }

  const loc = selectedId ? locateNode(targetDoc, selectedId) : null;
  const fallbackSection = targetDoc.sections[targetDoc.sections.length - 1];
  const fallbackCol = fallbackSection.columns[fallbackSection.columns.length - 1];

  const targetSectionId = loc?.sectionId ?? fallbackSection.id;
  const targetColId = loc?.columnId ?? fallbackCol.id;

  const sections = targetDoc.sections.map((section) => {
    if (section.id !== targetSectionId) return section;
    const resolvedColId = section.columns.some((c) => c.id === targetColId)
      ? targetColId
      : section.columns[section.columns.length - 1]?.id;
    return {
      ...section,
      columns: section.columns.map((col) => {
        if (col.id !== resolvedColId) return col;
        return { ...col, children: [...col.children, inner] };
      }),
    };
  });

  return { document: { ...targetDoc, sections }, insertedId: inner.id };
}

/**
 * Clic en un elemento del catálogo (Anexo C §10.1):
 * - Si hay una columna o columna interna seleccionada, se agrega al final.
 * - Si hay un elemento seleccionado, se agrega al final de su misma columna.
 * - Si no hay nada seleccionado, va a la última columna de la última sección (creando sección si está vacía).
 */
export function insertElementIntoSelection(
  doc: PageDocument,
  selectedId: string | null,
  element: ElementNode,
): { document: PageDocument; insertedId: string } {
  let targetDoc = doc;
  if (targetDoc.sections.length === 0) {
    const newSec = createSectionNode(1);
    targetDoc = { ...targetDoc, sections: [newSec] };
  }

  const loc = selectedId ? locateNode(targetDoc, selectedId) : null;
  const lastSec = targetDoc.sections[targetDoc.sections.length - 1];
  const lastCol = lastSec.columns[lastSec.columns.length - 1];

  const targetSectionId = loc?.sectionId ?? lastSec.id;
  const targetColId = loc?.columnId ?? lastCol.id;
  const targetInnerColsId = loc?.innerColumnsId ?? null;
  const targetInnerColId = loc?.innerColumnId ?? null;

  const sections = targetDoc.sections.map((section) => {
    if (section.id !== targetSectionId) return section;
    const resolvedColId = section.columns.some((c) => c.id === targetColId)
      ? targetColId
      : section.columns[section.columns.length - 1]?.id;
    return {
      ...section,
      columns: section.columns.map((col) => {
        if (col.id !== resolvedColId) return col;
        if (targetInnerColsId && targetInnerColId) {
          return {
            ...col,
            children: col.children.map((child) => {
              if (!isInnerColumnsNode(child) || child.id !== targetInnerColsId) {
                return child;
              }
              return {
                ...child,
                columns: child.columns.map((innerCol) => {
                  if (innerCol.id !== targetInnerColId) return innerCol;
                  return { ...innerCol, children: [...innerCol.children, element] };
                }),
              };
            }),
          };
        }
        return { ...col, children: [...col.children, element] };
      }),
    };
  });

  return { document: { ...targetDoc, sections }, insertedId: element.id };
}

export function countDocumentNodes(doc: PageDocument | null): DocumentNodeStats {
  if (!doc) return { sections: 0, columns: 0, elements: 0 };
  let columns = 0;
  let elements = 0;
  for (const section of doc.sections) {
    columns += section.columns.length;
    for (const col of section.columns) {
      for (const child of col.children) {
        if (isInnerColumnsNode(child)) {
          columns += child.columns.length;
          for (const innerCol of child.columns) {
            elements += innerCol.children.length;
          }
        } else {
          elements += 1;
        }
      }
    }
  }
  return { sections: doc.sections.length, columns, elements };
}

export function getNodeShortPreview(node: ElementNode): string {
  const rawText =
    typeof node.props.text === 'string'
      ? node.props.text
      : typeof node.props.alt === 'string'
        ? node.props.alt
        : typeof node.props.label === 'string'
          ? node.props.label
          : typeof node.props.title === 'string'
            ? node.props.title
            : '';
  const trimmed = rawText.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed.length > 28 ? `${trimmed.slice(0, 28)}…` : trimmed;
}

/**
 * Actualiza de forma inmutable las propiedades (`props`) de cualquier nodo del árbol.
 */
export function updateNodeProps(
  doc: PageDocument,
  targetId: string,
  patch: Record<string, unknown>,
): PageDocument {
  return {
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.id === targetId) {
        return {
          ...section,
          props: { ...section.props, ...patch },
        };
      }
      return {
        ...section,
        columns: section.columns.map((col) => {
          if (col.id === targetId) {
            return {
              ...col,
              props: { ...col.props, ...patch },
            };
          }
          return {
            ...col,
            children: col.children.map((child) => {
              if (isInnerColumnsNode(child)) {
                if (child.id === targetId) {
                  return {
                    ...child,
                    props: { ...child.props, ...patch },
                  };
                }
                return {
                  ...child,
                  columns: child.columns.map((innerCol) => {
                    if (innerCol.id === targetId) {
                      return {
                        ...innerCol,
                        props: { ...innerCol.props, ...patch },
                      };
                    }
                    return {
                      ...innerCol,
                      children: innerCol.children.map((el) =>
                        el.id === targetId
                          ? { ...el, props: { ...el.props, ...patch } }
                          : el,
                      ),
                    };
                  }),
                };
              }
              return child.id === targetId
                ? { ...child, props: { ...child.props, ...patch } }
                : child;
            }),
          };
        }),
      };
    }),
  };
}

/**
 * Actualiza de forma inmutable la visibilidad por dispositivo de cualquier nodo.
 */
export function updateNodeVisibility(
  doc: PageDocument,
  targetId: string,
  visibility: VisibilityConfig,
): PageDocument {
  const mergeVis = (prev?: VisibilityConfig): VisibilityConfig => ({
    desktop: true,
    tablet: true,
    mobile: true,
    ...prev,
    ...visibility,
  });

  return {
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.id === targetId) {
        return { ...section, visibility: mergeVis(section.visibility) };
      }
      return {
        ...section,
        columns: section.columns.map((col) => {
          if (col.id === targetId) {
            return { ...col, visibility: mergeVis(col.visibility) };
          }
          return {
            ...col,
            children: col.children.map((child) => {
              if (isInnerColumnsNode(child)) {
                if (child.id === targetId) {
                  return { ...child, visibility: mergeVis(child.visibility) };
                }
                return {
                  ...child,
                  columns: child.columns.map((innerCol) => {
                    if (innerCol.id === targetId) {
                      return { ...innerCol, visibility: mergeVis(innerCol.visibility) };
                    }
                    return {
                      ...innerCol,
                      children: innerCol.children.map((el) =>
                        el.id === targetId
                          ? { ...el, visibility: mergeVis(el.visibility) }
                          : el,
                      ),
                    };
                  }),
                };
              }
              return child.id === targetId
                ? { ...child, visibility: mergeVis(child.visibility) }
                : child;
            }),
          };
        }),
      };
    }),
  };
}

/**
 * Actualiza las proporciones de ancho (%) de las columnas de una sección o columnas internas.
 */
export function updateColumnsWidths(
  doc: PageDocument,
  containerId: string,
  widths: number[],
): PageDocument {
  return {
    ...doc,
    sections: doc.sections.map((section) => {
      if (section.id === containerId) {
        return {
          ...section,
          columns: section.columns.map((col, idx) => ({
            ...col,
            props: {
              ...col.props,
              width: widths[idx] ?? col.props.width,
            },
          })),
        };
      }
      return {
        ...section,
        columns: section.columns.map((col) => ({
          ...col,
          children: col.children.map((child) => {
            if (isInnerColumnsNode(child) && child.id === containerId) {
              return {
                ...child,
                columns: child.columns.map((innerCol, idx) => ({
                  ...innerCol,
                  props: {
                    ...innerCol.props,
                    width: widths[idx] ?? innerCol.props.width,
                  },
                })),
              };
            }
            return child;
          }),
        })),
      };
    }),
  };
}

