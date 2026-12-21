import type {
  CardBlockType,
  CardLink,
  Funnel,
  FunnelPage,
  PlanEntitlement,
  TrackingEvent,
  VirtualCard,
} from '@/types/database';
import { hasFeatureEntitlement } from '@/domain/entitlements';
import { slugifyResourceName } from '@/domain/builder/library';
import { resolveVideoEmbedUrl, type VideoProvider } from '@/domain/builder/catalog';
import { sanitizeExternalUrl } from '@/domain/builder/schema';

export const CARD_BLOCK_TYPES: readonly CardBlockType[] = [
  'link',
  'funnel',
  'whatsapp',
  'cta',
  'social',
  'web',
  'email',
  'phone',
  'video',
  'promo_text',
  'separator',
] as const;

export type CardButtonStyle = 'solid' | 'outline' | 'soft';
export type CardSpacingMode = 'compact' | 'normal' | 'relaxed';
export type CardAlignMode = 'center' | 'left';

export interface CardThemeSettings {
  schema_version: number;
  background: string;
  surface: string;
  text: string;
  text_secondary: string;
  button_bg: string;
  button_text: string;
  button_radius: number;
  button_style: CardButtonStyle;
  font_family: string;
  align: CardAlignMode;
  spacing: CardSpacingMode;
  max_width: number;
}

export const DEFAULT_CARD_THEME: CardThemeSettings = {
  schema_version: 1,
  background: '#FFFFFF',
  surface: '#F7F7F7',
  text: '#0D0D0D',
  text_secondary: '#5D5D5D',
  button_bg: '#181818',
  button_text: '#FFFFFF',
  button_radius: 10,
  button_style: 'solid',
  font_family: 'Inter',
  align: 'center',
  spacing: 'normal',
  max_width: 440,
};

export interface CardThemePreset {
  id: 'minimal_light' | 'graphite_dark' | 'editorial_sand' | 'executive_blue';
  settings: Partial<CardThemeSettings>;
}

export const CARD_THEME_PRESETS: readonly CardThemePreset[] = [
  {
    id: 'minimal_light',
    settings: {
      background: '#FFFFFF',
      surface: '#F5F5F5',
      text: '#0D0D0D',
      text_secondary: '#5D5D5D',
      button_bg: '#181818',
      button_text: '#FFFFFF',
      button_radius: 10,
      button_style: 'solid',
    },
  },
  {
    id: 'graphite_dark',
    settings: {
      background: '#111111',
      surface: '#1C1C1C',
      text: '#F5F5F5',
      text_secondary: '#A3A3A3',
      button_bg: '#F5F5F5',
      button_text: '#111111',
      button_radius: 10,
      button_style: 'solid',
    },
  },
  {
    id: 'editorial_sand',
    settings: {
      background: '#F8F5F0',
      surface: '#EFEAE1',
      text: '#231F1B',
      text_secondary: '#6B6258',
      button_bg: '#231F1B',
      button_text: '#FAF8F5',
      button_radius: 6,
      button_style: 'solid',
    },
  },
  {
    id: 'executive_blue',
    settings: {
      background: '#F4F7FB',
      surface: '#FFFFFF',
      text: '#0F172A',
      text_secondary: '#475569',
      button_bg: '#0F4C81',
      button_text: '#FFFFFF',
      button_radius: 999,
      button_style: 'solid',
    },
  },
] as const;

export const CARD_FONT_OPTIONS = [
  'Inter',
  'DM Sans',
  'Plus Jakarta Sans',
  'Playfair Display',
  'IBM Plex Sans',
] as const;

function asString(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function asNumber(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function normalizeCardTheme(raw: unknown): CardThemeSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CARD_THEME };
  const obj = raw as Record<string, unknown>;
  const buttonStyle: CardButtonStyle =
    obj.button_style === 'outline' || obj.button_style === 'soft' || obj.button_style === 'solid'
      ? obj.button_style
      : DEFAULT_CARD_THEME.button_style;
  const align: CardAlignMode =
    obj.align === 'left' || obj.align === 'center' ? obj.align : DEFAULT_CARD_THEME.align;
  const spacing: CardSpacingMode =
    obj.spacing === 'compact' || obj.spacing === 'relaxed' || obj.spacing === 'normal'
      ? obj.spacing
      : DEFAULT_CARD_THEME.spacing;

  return {
    schema_version: 1,
    background: asString(obj.background, DEFAULT_CARD_THEME.background),
    surface: asString(obj.surface, DEFAULT_CARD_THEME.surface),
    text: asString(obj.text, DEFAULT_CARD_THEME.text),
    text_secondary: asString(obj.text_secondary, DEFAULT_CARD_THEME.text_secondary),
    button_bg: asString(obj.button_bg, DEFAULT_CARD_THEME.button_bg),
    button_text: asString(obj.button_text, DEFAULT_CARD_THEME.button_text),
    button_radius: asNumber(obj.button_radius, DEFAULT_CARD_THEME.button_radius, 0, 999),
    button_style: buttonStyle,
    font_family: asString(obj.font_family, DEFAULT_CARD_THEME.font_family),
    align,
    spacing,
    max_width: asNumber(obj.max_width, DEFAULT_CARD_THEME.max_width, 320, 640),
  };
}

export function sortCardLinks(links: CardLink[]): CardLink[] {
  return [...links].sort(
    (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  );
}

export function reorderCardLinks(
  links: CardLink[],
  linkId: string,
  direction: 'up' | 'down',
): CardLink[] {
  const sorted = sortCardLinks(links);
  const idx = sorted.findIndex((item) => item.id === linkId);
  if (idx < 0) return sorted;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= sorted.length) return sorted;

  const next = [...sorted];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return next.map((item, position) => ({ ...item, position }));
}

export function reorderCardLinksByIds(links: CardLink[], orderedIds: string[]): CardLink[] {
  const byId = new Map<string, CardLink>();
  for (const item of links) byId.set(item.id, item);

  const next: CardLink[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      next.push(found);
      byId.delete(id);
    }
  }
  for (const rest of sortCardLinks(Array.from(byId.values()))) {
    next.push(rest);
  }
  return next.map((item, position) => ({ ...item, position }));
}

export function generateGlobalUniqueCardSlug(
  desired: string,
  allCards: VirtualCard[],
  currentCardId?: string,
): string {
  const taken = new Set<string>();
  for (const card of allCards) {
    if (currentCardId && card.id === currentCardId) continue;
    taken.add(card.slug.trim().toLowerCase());
  }
  const base = slugifyResourceName(desired || 'tarjeta') || 'tarjeta';
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function canRemoveCardBadge(entitlements: PlanEntitlement[]): boolean {
  return hasFeatureEntitlement(entitlements, 'can_remove_card_badge');
}

/**
 * En planes sin `can_remove_card_badge` (FREE), el sello
 * «Crea la tuya gratis con Scale Sales Pro» es obligatorio.
 */
export function enforceCardBadgeRule(
  requestedShowBadge: boolean,
  entitlements: PlanEntitlement[],
): boolean {
  if (!canRemoveCardBadge(entitlements)) return true;
  return requestedShowBadge;
}

export function buildWhatsappHref(rawInput: string | null, message?: string): string | null {
  const raw = (rawInput ?? '').trim();
  if (!raw) return null;

  let baseUrl = '';
  if (raw.startsWith('https://wa.me/') || raw.startsWith('http://wa.me/')) {
    const safe = sanitizeExternalUrl(raw);
    if (!safe) return null;
    baseUrl = safe.split('?')[0];
  } else {
    const digits = raw.replace(/[^\d]/g, '');
    if (digits.length < 6) return null;
    baseUrl = `https://wa.me/${digits}`;
  }

  const trimmedMsg = message?.trim();
  if (trimmedMsg) {
    return `${baseUrl}?text=${encodeURIComponent(trimmedMsg)}`;
  }
  return baseUrl;
}

export function resolveCardBlockHref(
  block: CardLink,
  funnels: Funnel[],
  funnelPages: FunnelPage[],
): { href: string | null; isExternal: boolean } {
  const config = (block.config ?? {}) as Record<string, unknown>;

  switch (block.block_type) {
    case 'funnel': {
      if (!block.funnel_id) return { href: null, isExternal: false };
      const funnel = funnels.find((f) => f.id === block.funnel_id);
      if (!funnel) return { href: null, isExternal: false };
      const pages = funnelPages
        .filter((p) => p.funnel_id === funnel.id)
        .sort((a, b) => a.position - b.position);
      const firstPage = pages[0];
      if (!firstPage) return { href: null, isExternal: false };
      return { href: `/preview/${funnel.slug}/${firstPage.slug}`, isExternal: false };
    }
    case 'whatsapp': {
      const msg = typeof config.message === 'string' ? config.message : undefined;
      return { href: buildWhatsappHref(block.url, msg), isExternal: true };
    }
    case 'email': {
      const email = (block.url ?? '').trim().replace(/^mailto:/i, '');
      if (!email || !email.includes('@')) return { href: null, isExternal: false };
      const subject = typeof config.subject === 'string' && config.subject.trim()
        ? `?subject=${encodeURIComponent(config.subject.trim())}`
        : '';
      return { href: `mailto:${email}${subject}`, isExternal: false };
    }
    case 'phone': {
      const phone = (block.url ?? '').trim().replace(/^tel:/i, '').replace(/[^\d+]/g, '');
      if (phone.length < 5) return { href: null, isExternal: false };
      return { href: `tel:${phone}`, isExternal: false };
    }
    case 'link':
    case 'social':
    case 'web':
    case 'cta': {
      const safe = sanitizeExternalUrl(block.url ?? '');
      return { href: safe, isExternal: true };
    }
    default:
      return { href: null, isExternal: false };
  }
}

export function resolveCardVideoEmbed(block: CardLink): string | null {
  const rawUrl = (block.url ?? '').trim();
  if (!rawUrl) return null;
  const config = (block.config ?? {}) as Record<string, unknown>;
  const rawProvider = typeof config.provider === 'string' ? config.provider : '';
  const provider: VideoProvider =
    rawProvider === 'youtube' ||
    rawProvider === 'vimeo' ||
    rawProvider === 'wistia' ||
    rawProvider === 'panda_video' ||
    rawProvider === 'bitturbo'
      ? rawProvider
      : rawUrl.includes('vimeo.com')
        ? 'vimeo'
        : rawUrl.includes('wistia.')
          ? 'wistia'
          : rawUrl.includes('pandavideo.')
            ? 'panda_video'
            : rawUrl.includes('bitturbo')
              ? 'bitturbo'
              : 'youtube';
  return resolveVideoEmbedUrl(provider, rawUrl).embedUrl;
}

export function sanitizeCardImageSource(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/gif;base64,')
  ) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed);
}

export interface CardMetricsSummary {
  viewsCount: number;
  clicksCount: number;
  clicksByBlockId: Record<string, number>;
}

export function computeCardMetrics(
  cardId: string,
  trackingEvents: TrackingEvent[],
): CardMetricsSummary {
  let viewsCount = 0;
  let clicksCount = 0;
  const clicksByBlockId: Record<string, number> = {};

  for (const ev of trackingEvents) {
    if (ev.card_id !== cardId) continue;
    if (ev.event_name === 'card_viewed') {
      viewsCount += 1;
    } else if (ev.event_name === 'card_link_clicked') {
      clicksCount += 1;
      if (ev.element_id) {
        clicksByBlockId[ev.element_id] = (clicksByBlockId[ev.element_id] ?? 0) + 1;
      }
    }
  }

  return { viewsCount, clicksCount, clicksByBlockId };
}

export function isInteractiveCardBlock(type: CardBlockType): boolean {
  return type !== 'separator' && type !== 'promo_text' && type !== 'video';
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SSP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
