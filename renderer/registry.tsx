'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  FileText,
  Globe,
  Heart,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageCircle,
  Phone,
  Play,
  Share2,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
  Volume2,
  Zap,
  Shield,
} from 'lucide-react';
import {
  resolveResponsiveProps,
  sanitizeExternalUrl,
  type ButtonAction,
  type DeviceMode,
  type ElementNode,
  type HeadingLevel,
  type PageSettings,
  type TextAlign,
} from '@/domain/builder/schema';
import {
  buildSocialShareUrl,
  resolveVideoEmbedUrl,
  type AllowedIconName,
  type BulletListItem,
  type FaqItem,
  type RichTextBlock,
  type SocialLinkItem,
  type VideoProvider,
} from '@/domain/builder/catalog';
import { getOrInitEvergreenCountdownStart } from '@/services/countdown';

import type {
  Appointment,
  AppointmentType,
  AvailabilityRule,
  BlockedDate,
  Form,
} from '@/types/database';
import { FormRuntime } from '@/components/forms/form-runtime';
import { BookingWidget } from '@/components/calendar/booking-widget';

export interface RendererRefs {
  forms: Array<{ id: string; name: string; form_type: string }>;
  fullForms?: Form[];
  appointmentTypes: Array<{ id: string; name: string; duration_minutes: number }>;
  calendarData?: {
    appointmentTypes: AppointmentType[];
    rules: AvailabilityRule[];
    blockedDates: BlockedDate[];
    appointments: Appointment[];
  };
  popups: Array<{ id: string; name: string }>;
}

export interface RendererContext {
  settings: PageSettings;
  device: DeviceMode;
  locale: 'es' | 'en';
  funnelId?: string;
  pageId?: string | null;
  formMode?: 'preview' | 'live';
  refs?: RendererRefs;
  isEditorMode?: boolean;
  labels: {
    unknownNode: string;
    imagePlaceholder: string;
    unsafeUrlBlocked: string;
  };
  onButtonClick?: (elementId: string, action: ButtonAction | undefined) => void;
  onPopupOpen?: (elementId: string, popupId: string) => void;
  onCountdownExpire?: (elementId: string, action: string, target: string) => void;
  onRequestNextPage?: () => void;
}

export type ElementRendererComponent = React.FC<{
  node: ElementNode;
  props: Record<string, unknown>;
  ctx: RendererContext;
}>;

function normalizeHeadingLevel(raw: unknown): HeadingLevel {
  const num = Number(raw);
  if (num === 1 || num === 2 || num === 3 || num === 4) return num;
  if (Number.isFinite(num) && num < 1) return 1;
  return 2;
}

function normalizeTextAlign(raw: unknown, fallback: TextAlign = 'left'): TextAlign {
  if (raw === 'left' || raw === 'center' || raw === 'right' || raw === 'justify') {
    return raw;
  }
  return fallback;
}

function getAlignJustify(align: TextAlign): string {
  if (align === 'center') return 'center';
  if (align === 'right') return 'flex-end';
  return 'flex-start';
}

function getFontFamilyCss(fontName: string | undefined): string {
  const clean = (fontName || 'Inter').trim();
  if (clean.toLowerCase() === 'inter') {
    return 'var(--font-inter), "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
  }
  return `"${clean}", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
}

function appendCurrentQueryParams(url: string): string {
  if (typeof window === 'undefined') return url;
  if (!window.location.search || url.startsWith('#') || url.startsWith('mailto:') || url.startsWith('tel:')) {
    return url;
  }
  try {
    const isRelative = url.startsWith('/');
    const parsed = new URL(url, window.location.origin);
    const currentParams = new URLSearchParams(window.location.search);
    currentParams.forEach((value, key) => {
      if (!parsed.searchParams.has(key)) {
        parsed.searchParams.set(key, value);
      }
    });
    return isRelative ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();
  } catch {
    return url;
  }
}

function AllowedLucideIcon({
  name,
  size = 20,
  color,
  strokeWidth = 1.75,
}: {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const props = { size, strokeWidth, style: color ? { color } : undefined };
  switch (name as AllowedIconName) {
    case 'check_circle':
      return <CheckCircle2 {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'target':
      return <Target {...props} />;
    case 'award':
      return <Award {...props} />;
    case 'clock':
      return <Clock {...props} />;
    case 'calendar':
      return <Calendar {...props} />;
    case 'message_circle':
      return <MessageCircle {...props} />;
    case 'phone':
      return <Phone {...props} />;
    case 'mail':
      return <Mail {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'trending_up':
      return <TrendingUp {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'arrow_right':
      return <ArrowRight {...props} />;
    case 'star':
    default:
      return <Star {...props} />;
  }
}

function formatSpacingBox(raw: unknown): string | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const b = raw as Record<string, unknown>;
  const t = typeof b.top === 'number' ? b.top : 0;
  const r = typeof b.right === 'number' ? b.right : 0;
  const bt = typeof b.bottom === 'number' ? b.bottom : 0;
  const l = typeof b.left === 'number' ? b.left : 0;
  return `${t}px ${r}px ${bt}px ${l}px`;
}

function getShadowCss(shadow: unknown): string | undefined {
  switch (shadow) {
    case 'sm':
      return '0 1px 3px rgba(0,0,0,0.08)';
    case 'md':
      return '0 6px 18px rgba(0,0,0,0.12)';
    case 'lg':
      return '0 14px 32px rgba(0,0,0,0.16)';
    default:
      return undefined;
  }
}

/* 1. Titular (H1–H4) */
const HeadingRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const level = normalizeHeadingLevel(props.level);
  const text = typeof props.text === 'string' ? props.text : '';
  const align = normalizeTextAlign(props.align, 'left');
  const spec = ctx.settings.typography[`h${level}` as 'h1' | 'h2' | 'h3' | 'h4'];
  const fontSize =
    typeof props.font_size === 'number' && props.font_size > 0
      ? props.font_size
      : ctx.device === 'mobile'
        ? Math.max(20, Math.round(spec.size * 0.78))
        : ctx.device === 'tablet'
          ? Math.max(22, Math.round(spec.size * 0.9))
          : spec.size;
  const weight = props.bold
    ? 700
    : typeof props.weight === 'number'
      ? props.weight
      : spec.weight ?? (level === 1 ? 700 : 600);
  const color = typeof props.color === 'string' && props.color.trim() ? props.color : ctx.settings.colors.text;
  const maxWidth = typeof props.max_width === 'number' && props.max_width > 0 ? props.max_width : undefined;
  const letterSpacing =
    typeof props.letter_spacing === 'number' ? `${props.letter_spacing}px` : '-0.02em';
  const lineHeight =
    typeof props.line_height === 'number' && props.line_height > 0
      ? props.line_height
      : spec.line_height ?? 1.2;

  const style: React.CSSProperties = {
    margin: 0,
    fontFamily: getFontFamilyCss(typeof props.font === 'string' && props.font ? props.font : spec.font),
    fontSize: `${fontSize}px`,
    fontWeight: weight,
    fontStyle: props.italic ? 'italic' : 'normal',
    textDecoration: props.underline ? 'underline' : 'none',
    lineHeight,
    letterSpacing,
    color,
    textAlign: align,
    maxWidth: maxWidth ? `${maxWidth}px` : undefined,
    marginLeft: align === 'center' && maxWidth ? 'auto' : undefined,
    marginRight: align === 'center' && maxWidth ? 'auto' : align === 'right' && maxWidth ? 0 : undefined,
    width: '100%',
  };

  if (level === 1) return <h1 style={style}>{text}</h1>;
  if (level === 2) return <h2 style={style}>{text}</h2>;
  if (level === 3) return <h3 style={style}>{text}</h3>;
  return <h4 style={style}>{text}</h4>;
};

/* 2. Párrafo */
const ParagraphRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const text = typeof props.text === 'string' ? props.text : '';
  const align = normalizeTextAlign(props.align, 'left');
  const spec = ctx.settings.typography.body;
  const fontSize =
    typeof props.font_size === 'number' && props.font_size > 0 ? props.font_size : spec.size;
  const color =
    typeof props.color === 'string' && props.color.trim()
      ? props.color
      : ctx.settings.colors.text_secondary ?? ctx.settings.colors.text;
  const maxWidth = typeof props.max_width === 'number' && props.max_width > 0 ? props.max_width : undefined;
  const lineHeight =
    typeof props.line_height === 'number' && props.line_height > 0
      ? props.line_height
      : spec.line_height ?? 1.55;

  const style: React.CSSProperties = {
    margin: 0,
    fontFamily: getFontFamilyCss(typeof props.font === 'string' && props.font ? props.font : spec.font),
    fontSize: `${fontSize}px`,
    fontWeight: props.bold ? 700 : typeof props.weight === 'number' ? props.weight : spec.weight ?? 400,
    fontStyle: props.italic ? 'italic' : 'normal',
    textDecoration: props.underline ? 'underline' : 'none',
    lineHeight,
    color,
    textAlign: align,
    maxWidth: maxWidth ? `${maxWidth}px` : undefined,
    marginLeft: align === 'center' && maxWidth ? 'auto' : align === 'right' && maxWidth ? 'auto' : undefined,
    marginRight: align === 'center' && maxWidth ? 'auto' : undefined,
    width: '100%',
    whiteSpace: 'pre-line',
  };

  return <p style={style}>{text}</p>;
};

/* 3. Lista con viñetas */
const BulletListRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const items = Array.isArray(props.items) ? (props.items as BulletListItem[]) : [];
  const marker = typeof props.marker === 'string' ? props.marker : 'check';
  const markerColor =
    typeof props.marker_color === 'string' && props.marker_color.trim()
      ? props.marker_color
      : ctx.settings.colors.primary;
  const textColor =
    typeof props.color === 'string' && props.color.trim()
      ? props.color
      : ctx.settings.colors.text;
  const fontSize =
    typeof props.font_size === 'number' && props.font_size > 0
      ? props.font_size
      : ctx.settings.typography.body.size;
  const gap = typeof props.gap === 'number' && props.gap >= 0 ? props.gap : 10;
  const indent = typeof props.indent === 'number' && props.indent >= 0 ? props.indent : 0;

  return (
    <ul
      style={{
        listStyle: 'none',
        margin: 0,
        padding: 0,
        paddingLeft: `${indent}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: `${gap}px`,
        width: '100%',
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
        fontSize: `${fontSize}px`,
        color: textColor,
      }}
    >
      {items.map((item, idx) => (
        <li
          key={item.id || idx}
          style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', lineHeight: 1.5 }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: '3px',
              flexShrink: 0,
              color: markerColor,
            }}
          >
            {marker === 'dot' ? (
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '9999px',
                  backgroundColor: markerColor,
                  marginTop: '4px',
                }}
              />
            ) : marker === 'arrow' ? (
              <ArrowRight size={16} strokeWidth={2} />
            ) : marker === 'star' ? (
              <Star size={16} strokeWidth={2} />
            ) : marker === 'number' ? (
              <span style={{ fontWeight: 700, fontSize: '13px', minWidth: '18px' }}>
                {idx + 1}.
              </span>
            ) : (
              <Check size={16} strokeWidth={2.5} />
            )}
          </span>
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
};

/* 4. Editor de texto seguro (sin HTML crudo / sin XSS) */
const RichTextRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const blocks = Array.isArray(props.blocks) ? (props.blocks as RichTextBlock[]) : [];
  const textColor =
    typeof props.color === 'string' && props.color.trim()
      ? props.color
      : ctx.settings.colors.text;
  const fontSize =
    typeof props.font_size === 'number' && props.font_size > 0
      ? props.font_size
      : ctx.settings.typography.body.size;

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
        fontSize: `${fontSize}px`,
        color: textColor,
        lineHeight: 1.6,
      }}
    >
      {blocks.map((block, bIdx) => {
        const renderedSegments = (block.segments || []).map((seg, sIdx) => {
          let content: React.ReactNode = seg.text;
          if (seg.bold) content = <strong>{content}</strong>;
          if (seg.italic) content = <em>{content}</em>;
          if (seg.underline) content = <u>{content}</u>;
          if (seg.strike) content = <s>{content}</s>;
          const safeLink = seg.link ? sanitizeExternalUrl(seg.link) : null;
          if (safeLink) {
            content = (
              <a
                href={appendCurrentQueryParams(safeLink)}
                target={safeLink.startsWith('http') ? '_blank' : undefined}
                rel={safeLink.startsWith('http') ? 'noopener noreferrer' : undefined}
                style={{ color: '#0169CC', textDecoration: 'underline' }}
              >
                {content}
              </a>
            );
          }
          return <React.Fragment key={seg.id || sIdx}>{content}</React.Fragment>;
        });

        const align = block.align ?? 'left';
        if (block.kind === 'h3') {
          return (
            <h3
              key={block.id || bIdx}
              style={{ margin: 0, fontSize: '20px', fontWeight: 600, textAlign: align }}
            >
              {renderedSegments}
            </h3>
          );
        }
        if (block.kind === 'ul') {
          return (
            <ul
              key={block.id || bIdx}
              style={{ margin: 0, paddingLeft: '20px', textAlign: align, listStyleType: 'disc' }}
            >
              <li>{renderedSegments}</li>
            </ul>
          );
        }
        return (
          <p key={block.id || bIdx} style={{ margin: 0, textAlign: align, whiteSpace: 'pre-line' }}>
            {renderedSegments}
          </p>
        );
      })}
    </div>
  );
};

/* 5. Imagen */
const ImageRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const [broken, setBroken] = useState(false);
  const rawSrc = typeof props.src === 'string' ? props.src.trim() : '';
  const safeSrc = rawSrc ? sanitizeExternalUrl(rawSrc) : null;
  const alt = typeof props.alt === 'string' ? props.alt : '';
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const aspectRatio =
    typeof props.aspect_ratio === 'string' && props.aspect_ratio.trim()
      ? props.aspect_ratio
      : '16/9';
  const objectFit =
    props.object_fit === 'contain' || props.object_fit === 'fill' ? props.object_fit : 'cover';
  const widthPercent =
    typeof props.width_percent === 'number' && props.width_percent > 0 && props.width_percent <= 100
      ? props.width_percent
      : 100;
  const align = normalizeTextAlign(props.align, 'center');
  const rawLink = typeof props.link_url === 'string' ? props.link_url.trim() : '';
  const safeLink = rawLink ? sanitizeExternalUrl(rawLink) : null;
  const hasUnsafeSrc = Boolean(rawSrc) && !safeSrc;
  const borderWidth = typeof props.border_width === 'number' ? props.border_width : 0;
  const borderColor = typeof props.border_color === 'string' ? props.border_color : '#DFDFDF';

  const content =
    safeSrc && !broken ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={safeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: `${radius}px`,
          objectFit,
          aspectRatio: aspectRatio === 'auto' ? undefined : aspectRatio,
          border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : undefined,
          boxShadow: getShadowCss(props.shadow),
        }}
      />
    ) : (
      <div
        role="img"
        aria-label={alt || ctx.labels.imagePlaceholder}
        style={{
          width: '100%',
          aspectRatio: aspectRatio === 'auto' ? '16/9' : aspectRatio,
          borderRadius: `${radius}px`,
          backgroundColor: '#ECECEC',
          border: '1px dashed rgba(0,0,0,0.16)',
          color: '#5D5D5D',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '16px',
          textAlign: 'center',
        }}
      >
        <ImageIcon size={24} strokeWidth={1.5} />
        <span style={{ fontSize: '13px', fontWeight: 500 }}>
          {hasUnsafeSrc ? ctx.labels.unsafeUrlBlocked : alt || ctx.labels.imagePlaceholder}
        </span>
      </div>
    );

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align) }}>
      <div style={{ width: `${widthPercent}%` }}>
        {safeLink ? (
          <a
            href={appendCurrentQueryParams(safeLink)}
            style={{ display: 'block', width: '100%', textDecoration: 'none' }}
          >
            {content}
          </a>
        ) : (
          content
        )}
      </div>
    </div>
  );
};

/* 6. Vídeo (YouTube, Vimeo, Wistia, BitTurbo, Panda Video) */
const VideoRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const provider = (typeof props.provider === 'string' ? props.provider : 'youtube') as VideoProvider;
  const rawUrl = typeof props.url === 'string' ? props.url.trim() : '';
  const aspectRatio =
    typeof props.aspect_ratio === 'string' && props.aspect_ratio.trim()
      ? props.aspect_ratio
      : '16/9';
  const widthPercent =
    typeof props.width_percent === 'number' && props.width_percent > 0 && props.width_percent <= 100
      ? props.width_percent
      : 100;
  const align = normalizeTextAlign(props.align, 'center');
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const { embedUrl, isDirectFile } = resolveVideoEmbedUrl(provider, rawUrl, {
    controls: props.controls !== false,
    autoplay: Boolean(props.autoplay) && !ctx.isEditorMode,
  });

  const providerLabel =
    provider === 'panda_video'
      ? 'Panda Video'
      : provider === 'bitturbo'
        ? 'BitTurbo'
        : provider === 'wistia'
          ? 'Wistia'
          : provider === 'vimeo'
            ? 'Vimeo'
            : 'YouTube';

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align) }}>
      <div
        style={{
          width: `${widthPercent}%`,
          aspectRatio,
          borderRadius: `${radius}px`,
          overflow: 'hidden',
          backgroundColor: '#181818',
          boxShadow: getShadowCss(props.shadow),
        }}
      >
        {embedUrl && isDirectFile ? (
          <video
            src={embedUrl}
            controls={props.controls !== false}
            style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
          />
        ) : embedUrl ? (
          <iframe
            src={embedUrl}
            title={providerLabel}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              color: '#EDEDED',
              padding: '16px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '9999px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Play size={22} strokeWidth={1.75} />
            </div>
            <span style={{ fontSize: '13px', fontWeight: 500 }}>
              {rawUrl && !sanitizeExternalUrl(rawUrl)
                ? ctx.labels.unsafeUrlBlocked
                : `${providerLabel} — ${ctx.locale === 'es' ? 'agrega una URL válida en el inspector' : 'add a valid URL in the inspector'}`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

/* 7. Audio */
const AudioRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const title = typeof props.title === 'string' ? props.title : '';
  const rawUrl = typeof props.url === 'string' ? props.url.trim() : '';
  const safeUrl = rawUrl ? sanitizeExternalUrl(rawUrl) : null;
  const widthPercent =
    typeof props.width_percent === 'number' && props.width_percent > 0 && props.width_percent <= 100
      ? props.width_percent
      : 100;
  const align = normalizeTextAlign(props.align, 'left');

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align) }}>
      <div
        style={{
          width: `${widthPercent}%`,
          padding: '12px 14px',
          borderRadius: `${ctx.settings.borders.radius}px`,
          border: '1px solid #DFDFDF',
          backgroundColor: '#F9F9F9',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0D0D0D' }}>
          <Volume2 size={16} strokeWidth={1.75} />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>
            {title || (ctx.locale === 'es' ? 'Reproductor de audio' : 'Audio player')}
          </span>
        </div>
        {safeUrl ? (
          <audio
            src={safeUrl}
            controls={props.controls !== false}
            style={{ width: '100%' }}
          />
        ) : (
          <span style={{ fontSize: '12px', color: '#5D5D5D' }}>
            {rawUrl
              ? ctx.labels.unsafeUrlBlocked
              : ctx.locale === 'es'
                ? 'Configura la URL del archivo de audio en el inspector.'
                : 'Set the audio file URL in the inspector.'}
          </span>
        )}
      </div>
    </div>
  );
};

/* 8. Icono */
const IconRenderer: ElementRendererComponent = ({ props }) => {
  const iconName = typeof props.icon_name === 'string' ? props.icon_name : 'star';
  const size = typeof props.size === 'number' && props.size >= 12 ? props.size : 32;
  const color = typeof props.color === 'string' && props.color.trim() ? props.color : '#181818';
  const bg =
    typeof props.background_color === 'string' && props.background_color.trim()
      ? props.background_color
      : 'transparent';
  const shape = typeof props.shape === 'string' ? props.shape : 'circle';
  const align = normalizeTextAlign(props.align, 'left');
  const safeLink =
    typeof props.link_url === 'string' ? sanitizeExternalUrl(props.link_url) : null;

  const badge = (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: shape === 'none' ? undefined : `${size + 24}px`,
        height: shape === 'none' ? undefined : `${size + 24}px`,
        borderRadius:
          shape === 'circle' ? '9999px' : shape === 'square' ? '10px' : undefined,
        backgroundColor: shape === 'none' ? 'transparent' : bg,
      }}
    >
      <AllowedLucideIcon name={iconName} size={size} color={color} />
    </span>
  );

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align) }}>
      {safeLink ? (
        <a href={appendCurrentQueryParams(safeLink)} style={{ textDecoration: 'none' }}>
          {badge}
        </a>
      ) : (
        badge
      )}
    </div>
  );
};

/* 9. Botón (NO abre pop-ups — Anexo C §9) */
const ButtonRenderer: ElementRendererComponent = ({ node, props, ctx }) => {
  const text = typeof props.text === 'string' ? props.text : '';
  const subtext = typeof props.subtext === 'string' ? props.subtext.trim() : '';
  const align = normalizeTextAlign(props.align, 'center');
  const fullWidth = Boolean(props.full_width);
  const bg =
    typeof props.background_color === 'string' && props.background_color.trim()
      ? props.background_color
      : ctx.settings.colors.primary;
  const fg =
    typeof props.text_color === 'string' && props.text_color.trim()
      ? props.text_color
      : ctx.settings.colors.primary_text ?? '#FFFFFF';
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const px = typeof props.padding_x === 'number' ? props.padding_x : 24;
  const py = typeof props.padding_y === 'number' ? props.padding_y : 12;
  const borderWidth = typeof props.border_width === 'number' ? props.border_width : 0;
  const borderColor =
    typeof props.border_color === 'string' && props.border_color.trim()
      ? props.border_color
      : bg;
  const iconPosition =
    props.icon_position === 'left' || props.icon_position === 'right'
      ? props.icon_position
      : 'none';
  const iconName = typeof props.icon_name === 'string' ? props.icon_name : 'arrow_right';
  const action = props.action as ButtonAction | undefined;

  const isExternalUnsafe =
    action?.type === 'external_url' && Boolean(action.url) && !sanitizeExternalUrl(action.url);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    if (isExternalUnsafe) {
      e.preventDefault();
      return;
    }
    if (action?.type === 'anchor' && action.section_id) {
      e.preventDefault();
      const target = document.getElementById(`ssp-section-${action.section_id}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      ctx.onButtonClick?.(node.id, action);
      return;
    }
    if (ctx.onButtonClick) {
      if (action?.type !== 'external_url') {
        e.preventDefault();
      }
      ctx.onButtonClick(node.id, action);
    }
  };

  const buttonStyle: React.CSSProperties = {
    display: 'inline-flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    width: fullWidth ? '100%' : 'auto',
    minHeight: '44px',
    padding: `${py}px ${px}px`,
    backgroundColor: bg,
    color: fg,
    border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : 'none',
    borderRadius: `${radius}px`,
    fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
    fontSize: typeof props.font_size === 'number' ? `${props.font_size}px` : '15px',
    fontWeight: 600,
    lineHeight: 1.25,
    cursor: isExternalUnsafe ? 'not-allowed' : 'pointer',
    textDecoration: 'none',
    opacity: isExternalUnsafe ? 0.6 : 1,
    boxShadow: props.shadow ? '0 8px 20px rgba(0,0,0,0.14)' : undefined,
    transition: 'opacity 150ms ease',
  };

  const inner = (
    <>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
        {iconPosition === 'left' && <AllowedLucideIcon name={iconName} size={16} color={fg} />}
        <span>{text}</span>
        {iconPosition === 'right' && <AllowedLucideIcon name={iconName} size={16} color={fg} />}
      </span>
      {subtext && (
        <span style={{ fontSize: '12px', fontWeight: 400, opacity: 0.85 }}>{subtext}</span>
      )}
    </>
  );

  const safeHref =
    action?.type === 'external_url' ? sanitizeExternalUrl(action.url) : null;

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align) }}>
      {safeHref ? (
        <a
          href={appendCurrentQueryParams(safeHref)}
          target={action?.type === 'external_url' && action.new_tab ? '_blank' : undefined}
          rel="noopener noreferrer"
          onClick={handleClick}
          style={buttonStyle}
        >
          {inner}
        </a>
      ) : (
        <button type="button" onClick={handleClick} style={buttonStyle} disabled={isExternalUnsafe}>
          {inner}
        </button>
      )}
    </div>
  );
};

/* 10. Botón pop-up (único elemento que abre pop-ups — Anexo C §9) */
const PopupButtonRenderer: ElementRendererComponent = ({ node, props, ctx }) => {
  const text = typeof props.text === 'string' ? props.text : '';
  const subtext = typeof props.subtext === 'string' ? props.subtext.trim() : '';
  const popupId = typeof props.popup_id === 'string' ? props.popup_id : '';
  const align = normalizeTextAlign(props.align, 'left');
  const fullWidth = Boolean(props.full_width);
  const bg =
    typeof props.background_color === 'string' && props.background_color.trim()
      ? props.background_color
      : ctx.settings.colors.primary;
  const fg =
    typeof props.text_color === 'string' && props.text_color.trim()
      ? props.text_color
      : ctx.settings.colors.primary_text ?? '#FFFFFF';
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const px = typeof props.padding_x === 'number' ? props.padding_x : 24;
  const py = typeof props.padding_y === 'number' ? props.padding_y : 12;

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align) }}>
      <button
        type="button"
        onClick={() => {
          if (popupId) ctx.onPopupOpen?.(node.id, popupId);
        }}
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '2px',
          width: fullWidth ? '100%' : 'auto',
          minHeight: '44px',
          padding: `${py}px ${px}px`,
          backgroundColor: bg,
          color: fg,
          border: 'none',
          borderRadius: `${radius}px`,
          fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
          fontSize: '15px',
          fontWeight: 600,
          cursor: 'pointer',
          boxShadow: props.shadow ? '0 8px 20px rgba(0,0,0,0.14)' : undefined,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <Layers size={15} strokeWidth={1.75} />
          <span>{text}</span>
        </span>
        {subtext && (
          <span style={{ fontSize: '12px', fontWeight: 400, opacity: 0.85 }}>{subtext}</span>
        )}
      </button>
    </div>
  );
};

/* 11–14. Formularios (form, form_inline, form_two_step, form_ssp) */
const FormWidgetRenderer: ElementRendererComponent = ({ node, props, ctx }) => {
  const formId = typeof props.form_id === 'string' ? props.form_id : '';
  const matched = ctx.refs?.forms.find((f) => f.id === formId);
  const submitLabel =
    typeof props.submit_label === 'string' && props.submit_label.trim()
      ? props.submit_label
      : ctx.locale === 'es'
        ? 'Enviar ahora'
        : 'Submit now';
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const buttonColor =
    typeof props.button_color === 'string' && props.button_color.trim()
      ? props.button_color
      : ctx.settings.colors.primary;
  const isInline = node.type === 'form_inline';
  const isTwoStep = node.type === 'form_two_step';
  const isSspWidget = node.type === 'form_ssp';
  const fullForm =
    !ctx.isEditorMode && formId
      ? ctx.refs?.fullForms?.find((f) => f.id === formId)
      : undefined;

  if (fullForm) {
    return (
      <FormRuntime
        form={fullForm}
        mode={ctx.formMode ?? 'live'}
        funnelId={ctx.funnelId}
        pageId={ctx.pageId}
        submitLabelOverride={
          typeof props.submit_label === 'string' && props.submit_label.trim()
            ? props.submit_label
            : undefined
        }
        buttonColor={buttonColor}
        borderRadius={radius}
        showTitle={props.show_title !== false}
        onRequestNextPage={ctx.onRequestNextPage}
      />
    );
  }

  const heading = isSspWidget
    ? matched?.name ??
      (ctx.locale === 'es' ? 'Formulario SSP sin vincular' : 'Unlinked SSP Form')
    : isTwoStep
      ? ctx.locale === 'es'
        ? 'Formulario de 2 pasos'
        : 'Two-step form'
      : isInline
        ? ctx.locale === 'es'
          ? 'Formulario inline'
          : 'Inline form'
        : matched?.name ?? (ctx.locale === 'es' ? 'Formulario de captura' : 'Lead form');

  return (
    <div
      style={{
        width: '100%',
        padding: '18px',
        borderRadius: `${radius}px`,
        border: '1px solid #DFDFDF',
        backgroundColor: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
      }}
    >
      {props.show_title !== false && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} strokeWidth={1.75} style={{ color: '#0D0D0D' }} />
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#0D0D0D' }}>
              {heading}
            </span>
          </div>
          {isTwoStep && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '9999px',
                backgroundColor: '#F3F3F3',
                color: '#5D5D5D',
              }}
            >
              {ctx.locale === 'es' ? 'Paso 1 de 2' : 'Step 1 of 2'}
            </span>
          )}
        </div>
      )}

      {isSspWidget && !matched ? (
        <p style={{ margin: 0, fontSize: '13px', color: '#5D5D5D' }}>
          {ctx.locale === 'es'
            ? 'Selecciona un formulario ya creado en el inspector (no carga agendamientos).'
            : 'Choose an existing form in the inspector (does not load bookings).'}
        </p>
      ) : (
        <div
          style={{
            display: isInline ? 'grid' : 'flex',
            gridTemplateColumns: isInline ? '1fr 1fr auto' : undefined,
            flexDirection: isInline ? undefined : 'column',
            gap: '8px',
          }}
        >
          <div
            style={{
              height: '40px',
              borderRadius: '8px',
              border: '1px solid #DFDFDF',
              padding: '0 12px',
              display: 'flex',
              alignItems: 'center',
              fontSize: '13px',
              color: '#868686',
            }}
          >
            {ctx.locale === 'es' ? 'Tu nombre completo' : 'Your full name'}
          </div>
          <div
            style={{
              height: '40px',
              borderRadius: '8px',
              border: '1px solid #DFDFDF',
              padding: '0 12px',
              display: 'flex',
              alignItems: 'center',
              fontSize: '13px',
              color: '#868686',
            }}
          >
            {ctx.locale === 'es' ? 'tu@correo.com' : 'you@email.com'}
          </div>
          <button
            type="button"
            disabled
            style={{
              height: '40px',
              padding: '0 18px',
              borderRadius: `${radius}px`,
              backgroundColor: buttonColor,
              color: '#FFFFFF',
              border: 'none',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'default',
            }}
          >
            {submitLabel}
          </button>
        </div>
      )}

      {matched && (
        <span style={{ fontSize: '11px', color: '#868686' }}>
          {ctx.locale === 'es'
            ? `Conectado a: ${matched.name} (envío activo en vista pública)`
            : `Connected to: ${matched.name} (live submission on public page)`}
        </span>
      )}
    </div>
  );
};

/* 15. Calendario SSP */
const CalendarSspRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const apptId = typeof props.appointment_type_id === 'string' ? props.appointment_type_id : '';
  const matched = ctx.refs?.appointmentTypes.find((a) => a.id === apptId);
  const fullType = ctx.refs?.calendarData?.appointmentTypes.find((a) => a.id === apptId);
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const mockSlots = ['09:00', '10:30', '14:00', '16:30'];

  if (!ctx.isEditorMode && fullType && ctx.refs?.calendarData) {
    return (
      <BookingWidget
        appointmentType={fullType}
        rules={ctx.refs.calendarData.rules}
        blockedDates={ctx.refs.calendarData.blockedDates}
        appointments={ctx.refs.calendarData.appointments}
        mode={ctx.formMode ?? 'live'}
        funnelId={ctx.funnelId}
        pageId={ctx.pageId}
        showTitle={props.show_title !== false}
        accentColor={ctx.settings.colors.primary}
        borderRadius={radius}
      />
    );
  }

  return (
    <div
      style={{
        width: '100%',
        padding: '18px',
        borderRadius: `${radius}px`,
        border: '1px solid #DFDFDF',
        backgroundColor: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
      }}
    >
      {props.show_title !== false && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={16} strokeWidth={1.75} style={{ color: '#0D0D0D' }} />
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#0D0D0D' }}>
              {matched
                ? matched.name
                : ctx.locale === 'es'
                  ? 'Calendario SSP sin vincular'
                  : 'Unlinked SSP Calendar'}
            </span>
          </div>
          {matched && (
            <span style={{ fontSize: '12px', color: '#5D5D5D' }}>
              {matched.duration_minutes} min
            </span>
          )}
        </div>
      )}

      {!matched ? (
        <p style={{ margin: 0, fontSize: '13px', color: '#5D5D5D' }}>
          {ctx.locale === 'es'
            ? 'Selecciona un tipo de cita ya creado en el inspector para mostrar la agenda.'
            : 'Choose an existing appointment type in the inspector to display booking slots.'}
        </p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '8px' }}>
            {mockSlots.map((slot) => (
              <div
                key={slot}
                style={{
                  padding: '8px 6px',
                  borderRadius: '8px',
                  border: '1px solid #DFDFDF',
                  textAlign: 'center',
                  fontSize: '12px',
                  fontWeight: 500,
                  color: '#0D0D0D',
                }}
              >
                {slot}
              </div>
            ))}
          </div>
          <span style={{ fontSize: '11px', color: '#868686' }}>
            {ctx.locale === 'es'
              ? 'Vista previa del calendario (reservas reales activas en vista pública).'
              : 'Calendar preview (real availability & booking active on public page).'}
          </span>
        </>
      )}
    </div>
  );
};

/* 16. Separador */
const DividerRenderer: ElementRendererComponent = ({ props }) => {
  const thickness = typeof props.thickness === 'number' && props.thickness > 0 ? props.thickness : 1;
  const lineStyle =
    props.line_style === 'dashed' || props.line_style === 'dotted'
      ? props.line_style
      : 'solid';
  const color = typeof props.color === 'string' && props.color.trim() ? props.color : '#DFDFDF';
  const widthPercent =
    typeof props.width_percent === 'number' && props.width_percent > 0 && props.width_percent <= 100
      ? props.width_percent
      : 100;
  const align = normalizeTextAlign(props.align, 'center');

  return (
    <div style={{ display: 'flex', width: '100%', justifyContent: getAlignJustify(align), padding: '6px 0' }}>
      <hr
        style={{
          width: `${widthPercent}%`,
          margin: 0,
          border: 'none',
          borderTop: `${thickness}px ${lineStyle} ${color}`,
        }}
      />
    </div>
  );
};

/* 17. Espaciador */
const SpacerRenderer: ElementRendererComponent = ({ props }) => {
  const height = typeof props.height === 'number' && props.height >= 4 ? props.height : 32;
  return <div style={{ width: '100%', height: `${height}px` }} aria-hidden="true" />;
};

/* 18. Cuenta regresiva (Anexo C §8) */
const CountdownRenderer: ElementRendererComponent = ({ node, props, ctx }) => {
  const mode = props.mode === 'fixed' ? 'fixed' : 'evergreen';
  const durationMinutes =
    typeof props.duration_minutes === 'number' && props.duration_minutes > 0
      ? props.duration_minutes
      : 30;
  const targetDatetime =
    typeof props.target_datetime === 'string' ? props.target_datetime : '';
  const showDays = Boolean(props.show_days);
  const showHours = props.show_hours !== false;
  const showMinutes = props.show_minutes !== false;
  const showSeconds = props.show_seconds !== false;
  const label = typeof props.label === 'string' ? props.label : '';
  const align = normalizeTextAlign(props.align, 'center');
  const numberColor =
    typeof props.number_color === 'string' && props.number_color.trim()
      ? props.number_color
      : ctx.settings.colors.text;
  const cardBg =
    typeof props.card_background === 'string' && props.card_background.trim()
      ? props.card_background
      : '#F3F3F3';
  const radius =
    typeof props.radius === 'number' ? props.radius : ctx.settings.borders.radius;
  const onExpire = typeof props.on_expire === 'string' ? props.on_expire : 'none';
  const expireUrl = typeof props.expire_url === 'string' ? props.expire_url : '';
  const expirePageId = typeof props.expire_page_id === 'string' ? props.expire_page_id : '';

  const { isEditorMode, funnelId, onCountdownExpire } = ctx;
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [expiredFired, setExpiredFired] = useState(false);

  useEffect(() => {
    const computeRemaining = (): number => {
      if (mode === 'fixed' && targetDatetime) {
        const targetMs = new Date(targetDatetime).getTime();
        if (Number.isFinite(targetMs)) {
          return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
        }
        return 0;
      }
      if (isEditorMode) {
        return durationMinutes * 60;
      }
      const key = `${funnelId ?? 'page'}_${node.id}`;
      const startMs = getOrInitEvergreenCountdownStart(key);
      const endMs = startMs + durationMinutes * 60 * 1000;
      return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
    };

    const initialTimer = window.setTimeout(() => {
      const rem = computeRemaining();
      setRemainingSeconds(rem);
      if (rem === 0 && !expiredFired && !isEditorMode && onExpire !== 'none') {
        setExpiredFired(true);
        onCountdownExpire?.(
          node.id,
          onExpire,
          onExpire === 'external_url' ? expireUrl : expirePageId,
        );
      }
    }, 0);

    const interval = window.setInterval(() => {
      const rem = computeRemaining();
      setRemainingSeconds(rem);
      if (rem === 0 && !expiredFired && !isEditorMode && onExpire !== 'none') {
        setExpiredFired(true);
        onCountdownExpire?.(
          node.id,
          onExpire,
          onExpire === 'external_url' ? expireUrl : expirePageId,
        );
      }
    }, 1000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [
    mode,
    targetDatetime,
    durationMinutes,
    isEditorMode,
    funnelId,
    onCountdownExpire,
    node.id,
    onExpire,
    expireUrl,
    expirePageId,
    expiredFired,
  ]);

  const totalSec = remainingSeconds ?? durationMinutes * 60;

  // Rollover de unidades ocultas (Anexo C §8): si se oculta una unidad mayor, pasa a la siguiente visible
  let rem = totalSec;
  const units: Array<{ key: string; value: number; unitLabel: string }> = [];
  if (showDays) {
    const days = Math.floor(rem / 86400);
    rem -= days * 86400;
    units.push({ key: 'd', value: days, unitLabel: ctx.locale === 'es' ? 'Días' : 'Days' });
  }
  if (showHours) {
    const hours = Math.floor(rem / 3600);
    rem -= hours * 3600;
    units.push({ key: 'h', value: hours, unitLabel: ctx.locale === 'es' ? 'Horas' : 'Hours' });
  }
  if (showMinutes) {
    const mins = Math.floor(rem / 60);
    rem -= mins * 60;
    units.push({ key: 'm', value: mins, unitLabel: ctx.locale === 'es' ? 'Min' : 'Min' });
  }
  if (showSeconds) {
    units.push({ key: 's', value: rem, unitLabel: ctx.locale === 'es' ? 'Seg' : 'Sec' });
  }

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems:
          align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        gap: '10px',
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
      }}
    >
      {label && (
        <span style={{ fontSize: '13px', fontWeight: 600, color: ctx.settings.colors.text_secondary ?? '#5D5D5D' }}>
          {label}
        </span>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {units.length === 0 ? (
          <span style={{ fontSize: '12px', color: '#5D5D5D' }}>
            {ctx.locale === 'es'
              ? 'Activa al menos una unidad visible.'
              : 'Enable at least one visible unit.'}
          </span>
        ) : (
          units.map((u) => (
            <div
              key={u.key}
              style={{
                minWidth: '64px',
                padding: '10px 12px',
                borderRadius: `${radius}px`,
                backgroundColor: cardBg,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              <span
                style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  lineHeight: 1.1,
                  fontVariantNumeric: 'tabular-nums',
                  color: numberColor,
                }}
              >
                {String(u.value).padStart(2, '0')}
              </span>
              <span style={{ fontSize: '11px', fontWeight: 500, color: '#5D5D5D' }}>
                {u.unitLabel}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* 19. Preguntas frecuentes (FAQ) */
const FaqRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const items = Array.isArray(props.items) ? (props.items as FaqItem[]) : [];
  const defaultOpenFirst = props.default_open_first !== false;
  const borderColor =
    typeof props.border_color === 'string' && props.border_color.trim()
      ? props.border_color
      : '#E7E7E7';

  const [openIds, setOpenIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    items.forEach((item, idx) => {
      if (item.open_by_default || (defaultOpenFirst && idx === 0 && item.open_by_default !== false)) {
        initial.add(item.id);
      }
    });
    return initial;
  });

  const toggle = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderTop: `1px solid ${borderColor}`,
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
      }}
    >
      {items.map((item) => {
        const isOpen = openIds.has(item.id);
        return (
          <div key={item.id} style={{ borderBottom: `1px solid ${borderColor}` }}>
            <button
              type="button"
              onClick={() => toggle(item.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '14px 4px',
                background: 'transparent',
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '15px',
                fontWeight: 600,
                color: ctx.settings.colors.text,
              }}
            >
              <span>{item.question}</span>
              <ChevronDown
                size={16}
                strokeWidth={1.75}
                style={{
                  flexShrink: 0,
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 150ms ease',
                }}
              />
            </button>
            {isOpen && (
              <p
                style={{
                  margin: 0,
                  padding: '0 4px 14px 4px',
                  fontSize: '14px',
                  lineHeight: 1.55,
                  color: ctx.settings.colors.text_secondary ?? '#5D5D5D',
                  whiteSpace: 'pre-line',
                }}
              >
                {item.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

/* 20. Redes sociales (perfiles y botones para compartir — Anexo C §6.2 y §23 #8) */
const SocialLinksRenderer: ElementRendererComponent = ({ props, ctx }) => {
  const mode = props.mode === 'share' ? 'share' : 'profile';
  const items = Array.isArray(props.items)
    ? (props.items as SocialLinkItem[]).filter((i) => i.enabled !== false)
    : [];
  const align = normalizeTextAlign(props.align, 'center');
  const iconSize = typeof props.icon_size === 'number' && props.icon_size >= 14 ? props.icon_size : 18;
  const gap = typeof props.gap === 'number' && props.gap >= 0 ? props.gap : 10;
  const styleVariant =
    props.style === 'solid' || props.style === 'ghost' ? props.style : 'outline';
  const openNewTab = props.open_new_tab !== false;
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const getNetworkLabel = (item: SocialLinkItem) => {
    if (item.label?.trim()) return item.label;
    switch (item.network) {
      case 'facebook':
        return 'Facebook';
      case 'instagram':
        return 'Instagram';
      case 'whatsapp':
        return 'WhatsApp';
      case 'linkedin':
        return 'LinkedIn';
      case 'x':
        return 'X';
      case 'custom':
        return ctx.locale === 'es' ? 'Enlace' : 'Link';
    }
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://scalesales.pro';

  const handleCopy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        width: '100%',
        justifyContent: getAlignJustify(align),
        gap: `${gap}px`,
        fontFamily: getFontFamilyCss(ctx.settings.typography.body.font),
      }}
    >
      {items.map((item, idx) => {
        const itemKey = item.id || `${item.network}-${idx}`;
        const label = getNetworkLabel(item);
        const btnStyle: React.CSSProperties = {
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '8px 12px',
          borderRadius: `${ctx.settings.borders.radius}px`,
          fontSize: '13px',
          fontWeight: 500,
          textDecoration: 'none',
          cursor: 'pointer',
          backgroundColor:
            styleVariant === 'solid'
              ? ctx.settings.colors.primary
              : styleVariant === 'ghost'
                ? 'transparent'
                : '#FFFFFF',
          color:
            styleVariant === 'solid'
              ? ctx.settings.colors.primary_text ?? '#FFFFFF'
              : ctx.settings.colors.text,
          border:
            styleVariant === 'outline' ? '1px solid #DFDFDF' : '1px solid transparent',
        };

        const iconEl =
          item.network === 'custom' && item.custom_icon ? (
            <AllowedLucideIcon name={item.custom_icon} size={iconSize} />
          ) : mode === 'share' ? (
            copiedId === itemKey ? (
              <Copy size={iconSize - 2} strokeWidth={1.75} />
            ) : (
              <Share2 size={iconSize - 2} strokeWidth={1.75} />
            )
          ) : (
            <Globe size={iconSize - 2} strokeWidth={1.75} />
          );

        if (mode === 'share') {
          const shareTarget = buildSocialShareUrl(item.network, currentUrl, item.url);
          if (shareTarget.action === 'copy_link' || !shareTarget.href) {
            return (
              <button
                key={itemKey}
                type="button"
                onClick={() => void handleCopy(itemKey)}
                style={btnStyle}
              >
                {iconEl}
                <span>
                  {copiedId === itemKey
                    ? ctx.locale === 'es'
                      ? 'Enlace copiado'
                      : 'Link copied'
                    : label}
                </span>
              </button>
            );
          }
          return (
            <a
              key={itemKey}
              href={shareTarget.href}
              target={openNewTab ? '_blank' : undefined}
              rel="noopener noreferrer"
              style={btnStyle}
            >
              {iconEl}
              <span>{label}</span>
            </a>
          );
        }

        const safeHref = item.url ? sanitizeExternalUrl(item.url) : null;
        if (!safeHref) {
          return (
            <span key={itemKey} style={{ ...btnStyle, opacity: 0.55, cursor: 'default' }}>
              {iconEl}
              <span>{label}</span>
            </span>
          );
        }
        return (
          <a
            key={itemKey}
            href={appendCurrentQueryParams(safeHref)}
            target={openNewTab ? '_blank' : undefined}
            rel="noopener noreferrer"
            style={btnStyle}
          >
            {iconEl}
            <span>{label}</span>
          </a>
        );
      })}
    </div>
  );
};

export function UnknownNodeFallback({
  type,
  label,
}: {
  type: string;
  label: string;
}) {
  return (
    <div
      style={{
        width: '100%',
        padding: '12px 16px',
        borderRadius: '8px',
        border: '1px dashed rgba(146, 59, 15, 0.4)',
        backgroundColor: 'rgba(146, 59, 15, 0.06)',
        color: '#923B0F',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '13px',
      }}
    >
      <AlertTriangle size={16} strokeWidth={1.5} style={{ flexShrink: 0 }} />
      <span>
        {label}: <strong>{type}</strong>
      </span>
    </div>
  );
}

export const ELEMENT_RENDERERS: Record<string, ElementRendererComponent> = {
  heading: HeadingRenderer,
  paragraph: ParagraphRenderer,
  bullet_list: BulletListRenderer,
  rich_text: RichTextRenderer,
  image: ImageRenderer,
  video: VideoRenderer,
  audio: AudioRenderer,
  icon: IconRenderer,
  button: ButtonRenderer,
  popup_button: PopupButtonRenderer,
  form: FormWidgetRenderer,
  form_inline: FormWidgetRenderer,
  form_two_step: FormWidgetRenderer,
  form_ssp: FormWidgetRenderer,
  calendar_ssp: CalendarSspRenderer,
  divider: DividerRenderer,
  spacer: SpacerRenderer,
  countdown: CountdownRenderer,
  faq: FaqRenderer,
  social_links: SocialLinksRenderer,
};

export function renderElementNode(
  node: ElementNode,
  ctx: RendererContext,
): React.ReactNode {
  if (node.visibility && node.visibility[ctx.device] === false) {
    return null;
  }
  const resolvedProps = resolveResponsiveProps(node.props, node.responsive, ctx.device);
  const Renderer = ELEMENT_RENDERERS[node.type];
  if (!Renderer) {
    return (
      <UnknownNodeFallback
        key={node.id}
        type={node.type}
        label={ctx.labels.unknownNode}
      />
    );
  }
  const marginCss = formatSpacingBox(resolvedProps.margin);
  const paddingCss = formatSpacingBox(resolvedProps.padding);
  const rendered = <Renderer key={node.id} node={node} props={resolvedProps} ctx={ctx} />;

  if (marginCss || paddingCss) {
    return (
      <div key={node.id} style={{ width: '100%', margin: marginCss, padding: paddingCss }}>
        {rendered}
      </div>
    );
  }
  return rendered;
}
