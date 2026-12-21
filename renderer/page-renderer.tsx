'use client';

import React, { useMemo } from 'react';
import {
  FULL_CATALOG_ELEMENT_TYPES,
  isInnerColumnsNode,
  resolveResponsiveProps,
  sanitizeExternalUrl,
  validatePageDocument,
  type ButtonAction,
  type ColumnNode,
  type DeviceMode,
  type InnerColumnsNode,
  type PageDocument,
  type PageSettings,
  type SectionNode,
  type SpacingBox,
} from '@/domain/builder/schema';
import {
  renderElementNode,
  type RendererContext,
  type RendererRefs,
} from './registry';

export interface PageRendererLabels {
  unknownNode?: string;
  imagePlaceholder?: string;
  unsafeUrlBlocked?: string;
  emptyPage?: string;
  invalidDocument?: string;
}

export interface PageRendererProps {
  document: PageDocument | unknown;
  settings: PageSettings;
  device?: DeviceMode;
  locale: 'es' | 'en';
  funnelId?: string;
  pageId?: string | null;
  formMode?: 'preview' | 'live';
  refs?: RendererRefs;
  labels?: PageRendererLabels;
  onButtonClick?: (elementId: string, action: ButtonAction | undefined) => void;
  onPopupOpen?: (elementId: string, popupId: string) => void;
  onCountdownExpire?: (elementId: string, action: string, target: string) => void;
  onRequestNextPage?: () => void;
  className?: string;
}

function toPaddingCss(box: Partial<SpacingBox> | undefined, fallback = 0): string {
  const t = typeof box?.top === 'number' ? box.top : fallback;
  const r = typeof box?.right === 'number' ? box.right : fallback;
  const b = typeof box?.bottom === 'number' ? box.bottom : fallback;
  const l = typeof box?.left === 'number' ? box.left : fallback;
  return `${t}px ${r}px ${b}px ${l}px`;
}

function toMarginCss(box: Partial<SpacingBox> | undefined): string | undefined {
  if (!box) return undefined;
  return toPaddingCss(box, 0);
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

function InnerColumnsView({
  node,
  ctx,
}: {
  node: InnerColumnsNode;
  ctx: RendererContext;
}) {
  if (node.visibility && node.visibility[ctx.device] === false) return null;
  const resolved = resolveResponsiveProps(
    node.props as unknown as Record<string, unknown>,
    node.responsive,
    ctx.device,
  );
  const gap = typeof resolved.gap === 'number' ? resolved.gap : 16;
  const bg =
    typeof resolved.background_color === 'string' && resolved.background_color.trim()
      ? resolved.background_color
      : undefined;
  const visibleCols = node.columns
    .filter((c) => !c.visibility || c.visibility[ctx.device] !== false)
    .map((col) => ({
      col,
      resolved: resolveResponsiveProps(
        col.props as unknown as Record<string, unknown>,
        col.responsive,
        ctx.device,
      ),
    }));
  const stackOnMobile = resolved.stack_on_mobile !== false;

  return (
    <div
      style={{
        display: 'grid',
        width: '100%',
        gridTemplateColumns: buildGridTemplate(
          visibleCols.map((v) => ({
            width: typeof v.resolved.width === 'number' ? v.resolved.width : v.col.props.width,
          })),
          ctx.device,
          stackOnMobile,
        ),
        gap: `${gap}px`,
        padding: resolved.padding
          ? toPaddingCss(resolved.padding as Partial<SpacingBox>)
          : undefined,
        margin: toMarginCss(resolved.margin as Partial<SpacingBox> | undefined),
        backgroundColor: bg,
      }}
    >
      {visibleCols.map(({ col, resolved: colResolved }) => (
        <div
          key={col.id}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: `${typeof colResolved.gap === 'number' ? colResolved.gap : 12}px`,
            padding: toPaddingCss(colResolved.padding as Partial<SpacingBox> | undefined),
            backgroundColor:
              typeof colResolved.background_color === 'string' && colResolved.background_color.trim()
                ? colResolved.background_color
                : undefined,
            alignItems: getFlexAlign(colResolved.align as 'left' | 'center' | 'right' | undefined),
            justifyContent: getVerticalAlign(
              colResolved.vertical_align as 'top' | 'center' | 'bottom' | undefined,
            ),
            borderRadius: `${ctx.settings.borders.radius}px`,
            minWidth: 0,
          }}
        >
          {col.children.map((el) => renderElementNode(el, ctx))}
        </div>
      ))}
    </div>
  );
}

function ColumnView({
  col,
  ctx,
}: {
  col: ColumnNode;
  ctx: RendererContext;
}) {
  if (col.visibility && col.visibility[ctx.device] === false) return null;
  const colResolved = resolveResponsiveProps(
    col.props as unknown as Record<string, unknown>,
    col.responsive,
    ctx.device,
  );
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: `${typeof colResolved.gap === 'number' ? colResolved.gap : 16}px`,
        padding: toPaddingCss(colResolved.padding as Partial<SpacingBox> | undefined),
        backgroundColor:
          typeof colResolved.background_color === 'string' && colResolved.background_color.trim()
            ? colResolved.background_color
            : undefined,
        alignItems: getFlexAlign(colResolved.align as 'left' | 'center' | 'right' | undefined),
        justifyContent: getVerticalAlign(
          colResolved.vertical_align as 'top' | 'center' | 'bottom' | undefined,
        ),
        minWidth: 0,
      }}
    >
      {col.children.map((child) =>
        isInnerColumnsNode(child) ? (
          <InnerColumnsView key={child.id} node={child} ctx={ctx} />
        ) : (
          renderElementNode(child, ctx)
        ),
      )}
    </div>
  );
}

function SectionView({
  section,
  ctx,
}: {
  section: SectionNode;
  ctx: RendererContext;
}) {
  if (section.visibility && section.visibility[ctx.device] === false) return null;
  const resolved = resolveResponsiveProps(
    section.props as unknown as Record<string, unknown>,
    section.responsive,
    ctx.device,
  );
  const widthMode = resolved.width_mode === 'full' ? 'full' : 'boxed';
  const maxWidth =
    typeof resolved.max_width === 'number' && resolved.max_width > 0
      ? resolved.max_width
      : ctx.settings.canvas.max_width;
  const gap = typeof resolved.gap === 'number' ? resolved.gap : 24;
  const bgColor =
    typeof resolved.background_color === 'string' && resolved.background_color.trim()
      ? resolved.background_color
      : undefined;
  const rawBgImage =
    typeof resolved.background_image === 'string' ? resolved.background_image.trim() : '';
  const safeBgImage = rawBgImage ? sanitizeExternalUrl(rawBgImage) : null;
  const borderRadius =
    typeof resolved.border_radius === 'number' ? resolved.border_radius : 0;
  const borderWidth =
    typeof resolved.border_width === 'number' && resolved.border_width > 0
      ? resolved.border_width
      : 0;
  const borderColor =
    typeof resolved.border_color === 'string' && resolved.border_color.trim()
      ? resolved.border_color
      : '#DFDFDF';
  const overlay =
    typeof resolved.background_overlay === 'string' && resolved.background_overlay.trim()
      ? resolved.background_overlay
      : undefined;
  const shadow =
    resolved.shadow === 'sm'
      ? '0 1px 3px rgba(0,0,0,0.08)'
      : resolved.shadow === 'md'
        ? '0 6px 18px rgba(0,0,0,0.12)'
        : resolved.shadow === 'lg'
          ? '0 14px 32px rgba(0,0,0,0.16)'
          : undefined;

  const visibleCols = section.columns
    .filter((c) => !c.visibility || c.visibility[ctx.device] !== false)
    .map((col) => ({
      col,
      resolved: resolveResponsiveProps(
        col.props as unknown as Record<string, unknown>,
        col.responsive,
        ctx.device,
      ),
    }));
  const stackOnMobile = resolved.stack_on_mobile !== false;

  return (
    <section
      id={`ssp-section-${section.id}`}
      style={{
        position: 'relative',
        width: '100%',
        backgroundColor: bgColor,
        backgroundImage: safeBgImage ? `url("${safeBgImage}")` : undefined,
        backgroundSize: safeBgImage ? 'cover' : undefined,
        backgroundPosition: safeBgImage ? 'center' : undefined,
        borderRadius: borderRadius ? `${borderRadius}px` : undefined,
        border: borderWidth ? `${borderWidth}px solid ${borderColor}` : undefined,
        boxShadow: shadow,
        margin: toMarginCss(resolved.margin as Partial<SpacingBox> | undefined),
        overflow: borderRadius ? 'hidden' : undefined,
      }}
    >
      {overlay && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: overlay,
            pointerEvents: 'none',
          }}
        />
      )}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: widthMode === 'full' ? '100%' : `${maxWidth}px`,
          marginLeft: 'auto',
          marginRight: 'auto',
          padding: toPaddingCss(resolved.padding as Partial<SpacingBox> | undefined, 0),
          display: 'grid',
          gridTemplateColumns: buildGridTemplate(
            visibleCols.map((v) => ({
              width: typeof v.resolved.width === 'number' ? v.resolved.width : v.col.props.width,
            })),
            ctx.device,
            stackOnMobile,
          ),
          gap: `${gap}px`,
        }}
      >
        {visibleCols.map(({ col }) => (
          <ColumnView key={col.id} col={col} ctx={ctx} />
        ))}
      </div>
    </section>
  );
}

export function PageRenderer({
  document: rawDocument,
  settings,
  device = 'desktop',
  locale,
  funnelId,
  refs,
  labels,
  pageId,
  formMode,
  onButtonClick,
  onPopupOpen,
  onCountdownExpire,
  onRequestNextPage,
  className,
}: PageRendererProps) {
  const defaultLabels = useMemo(
    () => ({
      unknownNode:
        labels?.unknownNode ??
        (locale === 'es' ? 'Elemento no compatible' : 'Unsupported element'),
      imagePlaceholder:
        labels?.imagePlaceholder ??
        (locale === 'es' ? 'Imagen sin configurar' : 'Image placeholder'),
      unsafeUrlBlocked:
        labels?.unsafeUrlBlocked ??
        (locale === 'es' ? 'URL bloqueada por seguridad' : 'URL blocked for safety'),
      emptyPage:
        labels?.emptyPage ??
        (locale === 'es' ? 'Esta página aún no tiene secciones.' : 'This page has no sections yet.'),
      invalidDocument:
        labels?.invalidDocument ??
        (locale === 'es'
          ? 'No se pudo cargar la estructura de esta página.'
          : 'Could not load this page structure.'),
    }),
    [labels, locale],
  );

  const validation = useMemo(
    () => validatePageDocument(rawDocument, FULL_CATALOG_ELEMENT_TYPES),
    [rawDocument],
  );
  const safeBgImage = settings.background.image
    ? sanitizeExternalUrl(settings.background.image)
    : null;

  const ctx: RendererContext = useMemo(
    () => ({
      settings,
      device,
      locale,
      funnelId,
      pageId,
      formMode,
      refs,
      labels: {
        unknownNode: defaultLabels.unknownNode,
        imagePlaceholder: defaultLabels.imagePlaceholder,
        unsafeUrlBlocked: defaultLabels.unsafeUrlBlocked,
      },
      onButtonClick,
      onPopupOpen,
      onCountdownExpire,
      onRequestNextPage,
    }),
    [
      settings,
      device,
      locale,
      funnelId,
      pageId,
      formMode,
      refs,
      defaultLabels,
      onButtonClick,
      onPopupOpen,
      onCountdownExpire,
      onRequestNextPage,
    ],
  );

  return (
    <div
      className={className}
      data-ssp-renderer="v1"
      style={{
        width: '100%',
        minHeight: '100%',
        colorScheme: 'light',
        backgroundColor: settings.background.color || '#FFFFFF',
        backgroundImage: safeBgImage ? `url("${safeBgImage}")` : undefined,
        backgroundSize: safeBgImage ? 'cover' : undefined,
        backgroundPosition: safeBgImage ? 'center' : undefined,
        color: settings.colors.text || '#0D0D0D',
        fontFamily:
          'var(--font-inter), "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
        padding: toPaddingCss(settings.canvas.padding),
      }}
    >
      {!validation.document ? (
        <div
          style={{
            padding: '48px 24px',
            textAlign: 'center',
            color: '#5D5D5D',
            fontSize: '14px',
          }}
        >
          {defaultLabels.invalidDocument}
        </div>
      ) : validation.document.sections.length === 0 ? (
        <div
          style={{
            padding: '48px 24px',
            textAlign: 'center',
            color: '#5D5D5D',
            fontSize: '14px',
          }}
        >
          {defaultLabels.emptyPage}
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            maxWidth:
              settings.canvas.mode === 'full' ? '100%' : `${settings.canvas.max_width}px`,
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          {validation.document.sections.map((section) => (
            <SectionView key={section.id} section={section} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  );
}
