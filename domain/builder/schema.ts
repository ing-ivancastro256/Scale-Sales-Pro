import { z } from 'zod';

/**
 * Modelo central del documento del Constructor Visual — Anexo C v1.3 (§4 y §5)
 * Vocabulario fijo: página -> sección -> columna -> (elemento | columnas internas -> columna -> elemento)
 * Un único esquema versionado alimenta el editor y el renderizador público.
 */

export const CURRENT_SCHEMA_VERSION = 1;

export type DeviceMode = 'desktop' | 'tablet' | 'mobile';
export type HeadingLevel = 1 | 2 | 3 | 4;
export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type ColumnCount = 1 | 2 | 3 | 4;

export interface SpacingBox {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface FontStyleSpec {
  font: string;
  size: number;
  weight?: number;
  line_height?: number;
}

export interface PageSettings {
  seo: {
    title: string;
    description: string;
    share_image: string | null;
  };
  canvas: {
    mode: 'boxed' | 'full';
    max_width: number;
    padding: SpacingBox;
  };
  background: {
    color: string;
    image: string | null;
  };
  colors: {
    text: string;
    text_secondary?: string;
    primary: string;
    primary_text?: string;
  };
  typography: {
    body: FontStyleSpec;
    h1: FontStyleSpec;
    h2: FontStyleSpec;
    h3: FontStyleSpec;
    h4: FontStyleSpec;
  };
  borders: {
    radius: number;
  };
  tracking: Record<string, unknown>;
}

export interface ResponsiveOverrides {
  tablet?: Record<string, unknown>;
  mobile?: Record<string, unknown>;
}

export interface VisibilityConfig {
  desktop?: boolean;
  tablet?: boolean;
  mobile?: boolean;
}

export type ButtonAction =
  | { type: 'next_page' }
  | { type: 'specific_page'; page_id: string }
  | { type: 'external_url'; url: string; new_tab?: boolean }
  | { type: 'anchor'; section_id: string };

export interface ElementNode {
  id: string;
  type: string;
  props: Record<string, unknown>;
  responsive?: ResponsiveOverrides;
  visibility?: VisibilityConfig;
}

export interface InnerColumnNode {
  id: string;
  type: 'column';
  props: {
    width: number;
    padding?: Partial<SpacingBox>;
    background_color?: string;
    gap?: number;
    align?: 'left' | 'center' | 'right';
    vertical_align?: 'top' | 'center' | 'bottom';
  };
  responsive?: ResponsiveOverrides;
  children: ElementNode[];
  visibility?: VisibilityConfig;
}

/**
 * Columnas internas (un solo nivel dentro de una columna de sección — Anexo C §2)
 */
export interface InnerColumnsNode {
  id: string;
  type: 'inner_columns';
  props: {
    columns: ColumnCount;
    gap?: number;
    padding?: Partial<SpacingBox>;
    margin?: Partial<SpacingBox>;
    background_color?: string;
    stack_on_mobile?: boolean;
  };
  responsive?: ResponsiveOverrides;
  visibility?: VisibilityConfig;
  columns: InnerColumnNode[];
}

export type ColumnChildNode = ElementNode | InnerColumnsNode;

export function isInnerColumnsNode(node: ColumnChildNode): node is InnerColumnsNode {
  return node.type === 'inner_columns' && Array.isArray((node as InnerColumnsNode).columns);
}

export interface ColumnNode {
  id: string;
  type: 'column';
  props: {
    width: number;
    padding?: Partial<SpacingBox>;
    background_color?: string;
    gap?: number;
    align?: 'left' | 'center' | 'right';
    vertical_align?: 'top' | 'center' | 'bottom';
  };
  responsive?: ResponsiveOverrides;
  children: ColumnChildNode[];
  visibility?: VisibilityConfig;
}

export interface SectionNode {
  id: string;
  type: 'section';
  props: {
    columns: ColumnCount;
    width_mode?: 'boxed' | 'full';
    max_width?: number;
    gap?: number;
    padding?: Partial<SpacingBox>;
    margin?: Partial<SpacingBox>;
    background_color?: string;
    background_image?: string | null;
    background_overlay?: string;
    border_width?: number;
    border_color?: string;
    border_radius?: number;
    shadow?: 'none' | 'sm' | 'md' | 'lg';
    stack_on_mobile?: boolean;
  };
  responsive?: ResponsiveOverrides;
  visibility?: VisibilityConfig;
  columns: ColumnNode[];
}

export interface PageDocument {
  schema_version: number;
  settings?: PageSettings;
  sections: SectionNode[];
}

export interface ElementValidationIssue {
  code:
    | 'invalid_structure'
    | 'duplicate_id'
    | 'unknown_node_type'
    | 'multiple_h1'
    | 'unsafe_url';
  severity: 'error' | 'warning';
  nodeId?: string;
  detail?: string;
}

export const KNOWN_ELEMENT_TYPES_B21 = new Set<string>([
  'heading',
  'paragraph',
  'image',
  'button',
]);

export const FULL_CATALOG_ELEMENT_TYPES = new Set<string>([
  'heading',
  'paragraph',
  'bullet_list',
  'rich_text',
  'image',
  'video',
  'audio',
  'icon',
  'button',
  'popup_button',
  'form',
  'form_inline',
  'form_two_step',
  'form_ssp',
  'calendar_ssp',
  'divider',
  'spacer',
  'countdown',
  'faq',
  'social_links',
]);

export function sanitizeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function createDefaultPageSettings(title = ''): PageSettings {
  return {
    seo: {
      title,
      description: '',
      share_image: null,
    },
    canvas: {
      mode: 'boxed',
      max_width: 1100,
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
    },
    background: {
      color: '#FFFFFF',
      image: null,
    },
    colors: {
      text: '#0D0D0D',
      text_secondary: '#5D5D5D',
      primary: '#181818',
      primary_text: '#FFFFFF',
    },
    typography: {
      body: { font: 'Inter', size: 16, line_height: 1.55 },
      h1: { font: 'Inter', size: 40, weight: 700, line_height: 1.12 },
      h2: { font: 'Inter', size: 30, weight: 600, line_height: 1.2 },
      h3: { font: 'Inter', size: 22, weight: 600, line_height: 1.25 },
      h4: { font: 'Inter', size: 18, weight: 600, line_height: 1.3 },
    },
    borders: {
      radius: 8,
    },
    tracking: {},
  };
}

const spacingBoxPartialSchema = z
  .object({
    top: z.number().optional(),
    right: z.number().optional(),
    bottom: z.number().optional(),
    left: z.number().optional(),
  })
  .optional();

const visibilitySchema = z
  .object({
    desktop: z.boolean().optional(),
    tablet: z.boolean().optional(),
    mobile: z.boolean().optional(),
  })
  .optional();

const responsiveSchema = z
  .object({
    tablet: z.record(z.string(), z.unknown()).optional(),
    mobile: z.record(z.string(), z.unknown()).optional(),
  })
  .optional();

const elementNodeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  props: z.record(z.string(), z.unknown()).default({}),
  responsive: responsiveSchema,
  visibility: visibilitySchema,
});

const innerColumnSchema = z.object({
  id: z.string().min(1),
  type: z.literal('column'),
  props: z
    .object({
      width: z.number().positive().max(100).default(100),
      padding: spacingBoxPartialSchema,
      background_color: z.string().optional(),
      gap: z.number().min(0).optional(),
      align: z.enum(['left', 'center', 'right']).optional(),
      vertical_align: z.enum(['top', 'center', 'bottom']).optional(),
    })
    .default({ width: 100 }),
  responsive: responsiveSchema,
  children: z.array(elementNodeSchema).default([]),
  visibility: visibilitySchema,
});

const innerColumnsSchema = z.object({
  id: z.string().min(1),
  type: z.literal('inner_columns'),
  props: z
    .object({
      columns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).default(2),
      gap: z.number().min(0).optional(),
      padding: spacingBoxPartialSchema,
      margin: spacingBoxPartialSchema,
      background_color: z.string().optional(),
      stack_on_mobile: z.boolean().optional(),
    })
    .default({ columns: 2 }),
  responsive: responsiveSchema,
  visibility: visibilitySchema,
  columns: z.array(innerColumnSchema).default([]),
});

const columnSchema = z.object({
  id: z.string().min(1),
  type: z.literal('column'),
  props: z
    .object({
      width: z.number().positive().max(100).default(100),
      padding: spacingBoxPartialSchema,
      background_color: z.string().optional(),
      gap: z.number().min(0).optional(),
      align: z.enum(['left', 'center', 'right']).optional(),
      vertical_align: z.enum(['top', 'center', 'bottom']).optional(),
    })
    .default({ width: 100 }),
  responsive: responsiveSchema,
  children: z.array(z.union([innerColumnsSchema, elementNodeSchema])).default([]),
  visibility: visibilitySchema,
});

const sectionSchema = z.object({
  id: z.string().min(1),
  type: z.literal('section'),
    props: z
      .object({
        columns: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).default(1),
        width_mode: z.enum(['boxed', 'full']).optional(),
        max_width: z.number().positive().optional(),
        gap: z.number().min(0).optional(),
        padding: spacingBoxPartialSchema,
        margin: spacingBoxPartialSchema,
        background_color: z.string().optional(),
        background_image: z.string().nullable().optional(),
        background_overlay: z.string().optional(),
        border_width: z.number().min(0).optional(),
        border_color: z.string().optional(),
        border_radius: z.number().min(0).optional(),
        shadow: z.enum(['none', 'sm', 'md', 'lg']).optional(),
        stack_on_mobile: z.boolean().optional(),
      })
      .default({ columns: 1 }),
  responsive: responsiveSchema,
  visibility: visibilitySchema,
  columns: z.array(columnSchema).default([]),
});

export const pageDocumentSchema = z.object({
  schema_version: z.number().int().positive(),
  settings: z.record(z.string(), z.unknown()).optional(),
  sections: z.array(sectionSchema).default([]),
});

export function validatePageDocument(
  doc: unknown,
  knownTypes: Set<string> = KNOWN_ELEMENT_TYPES_B21,
): {
  valid: boolean;
  document: PageDocument | null;
  issues: ElementValidationIssue[];
} {
  const parsed = pageDocumentSchema.safeParse(doc);
  if (!parsed.success) {
    return {
      valid: false,
      document: null,
      issues: [
        {
          code: 'invalid_structure',
          severity: 'error',
          detail: parsed.error.issues[0]?.message ?? 'Invalid document structure',
        },
      ],
    };
  }

  const normalized = parsed.data as unknown as PageDocument;
  const issues: ElementValidationIssue[] = [];
  const seenIds = new Set<string>();
  let h1Count = 0;

  const trackId = (id: string) => {
    if (seenIds.has(id)) {
      issues.push({ code: 'duplicate_id', severity: 'error', nodeId: id });
    } else {
      seenIds.add(id);
    }
  };

  const inspectElement = (el: ElementNode) => {
    trackId(el.id);
    if (!knownTypes.has(el.type)) {
      issues.push({
        code: 'unknown_node_type',
        severity: 'warning',
        nodeId: el.id,
        detail: el.type,
      });
    }
    if (el.type === 'heading' && el.props.level === 1) {
      h1Count += 1;
    }
    if (el.type === 'image' && typeof el.props.src === 'string' && el.props.src.trim()) {
      if (!sanitizeExternalUrl(el.props.src)) {
        issues.push({
          code: 'unsafe_url',
          severity: 'warning',
          nodeId: el.id,
          detail: 'image.src',
        });
      }
    }
    if (el.type === 'button') {
      const action = el.props.action as { type?: string; url?: string } | undefined;
      if (action?.type === 'external_url' && action.url && !sanitizeExternalUrl(action.url)) {
        issues.push({
          code: 'unsafe_url',
          severity: 'warning',
          nodeId: el.id,
          detail: 'button.action.url',
        });
      }
    }
    if ((el.type === 'video' || el.type === 'audio') && typeof el.props.url === 'string' && el.props.url.trim()) {
      if (!sanitizeExternalUrl(el.props.url)) {
        issues.push({
          code: 'unsafe_url',
          severity: 'warning',
          nodeId: el.id,
          detail: `${el.type}.url`,
        });
      }
    }
    if (el.type === 'countdown' && el.props.on_expire === 'external_url' && typeof el.props.expire_url === 'string' && el.props.expire_url.trim()) {
      if (!sanitizeExternalUrl(el.props.expire_url)) {
        issues.push({
          code: 'unsafe_url',
          severity: 'warning',
          nodeId: el.id,
          detail: 'countdown.expire_url',
        });
      }
    }
  };

  for (const section of normalized.sections) {
    trackId(section.id);
    for (const col of section.columns) {
      trackId(col.id);
      for (const child of col.children) {
        if (isInnerColumnsNode(child)) {
          trackId(child.id);
          for (const innerCol of child.columns) {
            trackId(innerCol.id);
            for (const innerEl of innerCol.children) {
              inspectElement(innerEl);
            }
          }
        } else {
          inspectElement(child);
        }
      }
    }
  }

  if (h1Count > 1) {
    issues.push({
      code: 'multiple_h1',
      severity: 'warning',
      detail: String(h1Count),
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  return { valid: !hasError, document: normalized, issues };
}

export function resolveResponsiveProps(
  baseProps: Record<string, unknown>,
  responsive: ResponsiveOverrides | undefined,
  device: DeviceMode,
): Record<string, unknown> {
  if (device === 'desktop') return baseProps;
  const withTablet = responsive?.tablet
    ? { ...baseProps, ...responsive.tablet }
    : baseProps;
  if (device === 'tablet') return withTablet;
  return responsive?.mobile ? { ...withTablet, ...responsive.mobile } : withTablet;
}
