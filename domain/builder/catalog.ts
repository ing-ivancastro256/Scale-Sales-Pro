import { generateId } from '@/domain/ids';
import {
  sanitizeExternalUrl,
  type ColumnCount,
  type ElementNode,
} from './schema';

/**
 * Catálogo oficial v1 — Anexo C v1.3 (§5 y §6)
 * 8 estructuras (sección 1–4 col, columnas internas 1–4 col)
 * + 20 elementos en 5 categorías.
 * NO hay elemento "subtítulo" ni titulares H5/H6.
 */

export type CatalogCategoryId =
  | 'text'
  | 'media'
  | 'conversion'
  | 'forms'
  | 'other';

export type CatalogElementType =
  | 'heading'
  | 'paragraph'
  | 'bullet_list'
  | 'rich_text'
  | 'image'
  | 'video'
  | 'audio'
  | 'icon'
  | 'button'
  | 'popup_button'
  | 'form'
  | 'form_inline'
  | 'form_two_step'
  | 'form_ssp'
  | 'calendar_ssp'
  | 'divider'
  | 'spacer'
  | 'countdown'
  | 'faq'
  | 'social_links';

export type VideoProvider =
  | 'youtube'
  | 'vimeo'
  | 'wistia'
  | 'bitturbo'
  | 'panda_video';

export type SocialNetworkKey =
  | 'facebook'
  | 'instagram'
  | 'whatsapp'
  | 'linkedin'
  | 'x'
  | 'custom';

export interface CatalogElementDef {
  type: CatalogElementType;
  category: CatalogCategoryId;
}

export const CATALOG_CATEGORIES: CatalogCategoryId[] = [
  'text',
  'media',
  'conversion',
  'forms',
  'other',
];

export const CATALOG_ELEMENTS: CatalogElementDef[] = [
  // Texto (4)
  { type: 'heading', category: 'text' },
  { type: 'paragraph', category: 'text' },
  { type: 'bullet_list', category: 'text' },
  { type: 'rich_text', category: 'text' },
  // Multimedia (4)
  { type: 'image', category: 'media' },
  { type: 'video', category: 'media' },
  { type: 'audio', category: 'media' },
  { type: 'icon', category: 'media' },
  // Conversión (2)
  { type: 'button', category: 'conversion' },
  { type: 'popup_button', category: 'conversion' },
  // Formularios y reservas (5)
  { type: 'form', category: 'forms' },
  { type: 'form_inline', category: 'forms' },
  { type: 'form_two_step', category: 'forms' },
  { type: 'form_ssp', category: 'forms' },
  { type: 'calendar_ssp', category: 'forms' },
  // Otros (5)
  { type: 'divider', category: 'other' },
  { type: 'spacer', category: 'other' },
  { type: 'countdown', category: 'other' },
  { type: 'faq', category: 'other' },
  { type: 'social_links', category: 'other' },
];

export const STRUCTURE_VARIANTS: ColumnCount[] = [1, 2, 3, 4];

export const PAGE_FONT_OPTIONS = [
  'Inter',
  'Poppins',
  'Plus Jakarta Sans',
  'DM Sans',
  'Montserrat',
  'Lora',
  'Georgia',
] as const;

export const ICON_CHOICES = [
  'star',
  'check_circle',
  'shield',
  'zap',
  'target',
  'award',
  'clock',
  'calendar',
  'message_circle',
  'phone',
  'mail',
  'heart',
  'trending_up',
  'users',
  'sparkles',
  'arrow_right',
] as const;

export type AllowedIconName = (typeof ICON_CHOICES)[number];

export interface BulletListItem {
  id: string;
  text: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  open_by_default?: boolean;
}

export interface RichTextSegment {
  id: string;
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  link?: string;
}

export interface RichTextBlock {
  id: string;
  kind: 'p' | 'h3' | 'ul';
  align?: 'left' | 'center' | 'right';
  segments: RichTextSegment[];
}

export interface SocialLinkItem {
  id: string;
  network: SocialNetworkKey;
  url: string;
  label?: string;
  custom_icon?: AllowedIconName;
  enabled: boolean;
}

export function makeElementId(prefix = 'el'): string {
  return `${prefix}_${generateId().replace(/-/g, '').slice(0, 8)}`;
}

export function isCatalogElementType(value: string): value is CatalogElementType {
  return CATALOG_ELEMENTS.some((e) => e.type === value);
}

export function createCatalogElement(
  type: CatalogElementType,
  locale: 'es' | 'en',
): ElementNode {
  const isEs = locale === 'es';
  const id = makeElementId('el');

  switch (type) {
    case 'heading':
      return {
        id,
        type,
        props: {
          text: isEs ? 'Nuevo titular' : 'New heading',
          level: 2,
          align: 'left',
          bold: false,
          italic: false,
          underline: false,
        },
        responsive: {},
      };
    case 'paragraph':
      return {
        id,
        type,
        props: {
          text: isEs
            ? 'Escribe aquí tu mensaje principal para explicar el valor de tu oferta con claridad.'
            : 'Write your main message here to clearly explain the value of your offer.',
          align: 'left',
          line_height: 1.55,
        },
        responsive: {},
      };
    case 'bullet_list':
      return {
        id,
        type,
        props: {
          marker: 'check',
          marker_color: '#181818',
          gap: 10,
          indent: 0,
          items: [
            {
              id: makeElementId('li'),
              text: isEs ? 'Primer beneficio concreto de tu oferta' : 'First concrete benefit of your offer',
            },
            {
              id: makeElementId('li'),
              text: isEs ? 'Segundo resultado medible para el cliente' : 'Second measurable outcome for the client',
            },
            {
              id: makeElementId('li'),
              text: isEs ? 'Garantía o soporte incluido' : 'Included guarantee or support',
            },
          ] satisfies BulletListItem[],
        },
        responsive: {},
      };
    case 'rich_text':
      return {
        id,
        type,
        props: {
          blocks: [
            {
              id: makeElementId('rtb'),
              kind: 'p',
              align: 'left',
              segments: [
                {
                  id: makeElementId('rts'),
                  text: isEs
                    ? 'Este es un bloque de texto enriquecido seguro. '
                    : 'This is a safe rich text block. ',
                },
                {
                  id: makeElementId('rts'),
                  text: isEs ? 'Puedes destacar frases clave' : 'You can highlight key phrases',
                  bold: true,
                },
                {
                  id: makeElementId('rts'),
                  text: isEs ? ' sin usar HTML inseguro.' : ' without unsafe HTML.',
                },
              ],
            },
          ] satisfies RichTextBlock[],
        },
        responsive: {},
      };
    case 'image':
      return {
        id,
        type,
        props: {
          src: '',
          alt: isEs ? 'Imagen de la sección' : 'Section image',
          radius: 8,
          aspect_ratio: '16/9',
          object_fit: 'cover',
          align: 'center',
          width_percent: 100,
        },
        responsive: {},
      };
    case 'video':
      return {
        id,
        type,
        props: {
          provider: 'youtube' satisfies VideoProvider,
          url: '',
          aspect_ratio: '16/9',
          controls: true,
          autoplay: false,
          width_percent: 100,
          align: 'center',
          poster_url: '',
        },
        responsive: {},
      };
    case 'audio':
      return {
        id,
        type,
        props: {
          title: isEs ? 'Audio de presentación' : 'Intro audio',
          url: '',
          controls: true,
          width_percent: 100,
          align: 'left',
        },
        responsive: {},
      };
    case 'icon':
      return {
        id,
        type,
        props: {
          icon_name: 'star' satisfies AllowedIconName,
          size: 32,
          color: '#181818',
          background_color: '#F3F3F3',
          shape: 'circle',
          align: 'left',
          link_url: '',
        },
        responsive: {},
      };
    case 'button':
      return {
        id,
        type,
        props: {
          text: isEs ? 'Continuar' : 'Continue',
          subtext: '',
          align: 'left',
          full_width: false,
          icon_position: 'none',
          icon_name: 'arrow_right',
          padding_x: 24,
          padding_y: 12,
          border_width: 0,
          border_color: '#181818',
          hover_background_color: '#303030',
          shadow: false,
          action: { type: 'next_page' },
        },
        responsive: {},
      };
    case 'popup_button':
      return {
        id,
        type,
        props: {
          text: isEs ? 'Abrir oferta' : 'Open offer',
          subtext: '',
          align: 'left',
          full_width: false,
          popup_id: '',
          padding_x: 24,
          padding_y: 12,
          border_width: 0,
          border_color: '#181818',
          shadow: false,
        },
        responsive: {},
      };
    case 'form':
    case 'form_inline':
    case 'form_two_step':
      return {
        id,
        type,
        props: {
          form_id: '',
          submit_label:
            type === 'form_two_step'
              ? isEs
                ? 'Paso 1: Continuar'
                : 'Step 1: Continue'
              : isEs
                ? 'Enviar ahora'
                : 'Submit now',
          success_message: isEs
            ? 'Gracias, recibimos tus datos.'
            : 'Thank you, we received your details.',
          button_color: '',
          radius: 8,
        },
        responsive: {},
      };
    case 'form_ssp':
      return {
        id,
        type,
        props: {
          form_id: '',
          show_title: true,
          radius: 8,
        },
        responsive: {},
      };
    case 'calendar_ssp':
      return {
        id,
        type,
        props: {
          appointment_type_id: '',
          show_title: true,
          radius: 8,
        },
        responsive: {},
      };
    case 'divider':
      return {
        id,
        type,
        props: {
          thickness: 1,
          line_style: 'solid',
          color: '#DFDFDF',
          width_percent: 100,
          align: 'center',
        },
        responsive: {},
      };
    case 'spacer':
      return {
        id,
        type,
        props: {
          height: 32,
        },
        responsive: {},
      };
    case 'countdown':
      return {
        id,
        type,
        props: {
          mode: 'evergreen', // 'fixed' | 'evergreen'
          target_datetime: '',
          duration_minutes: 30,
          timezone: 'America/Bogota',
          label: isEs ? 'La oferta termina en' : 'Offer ends in',
          show_days: false,
          show_hours: true,
          show_minutes: true,
          show_seconds: true,
          on_expire: 'none', // 'none' | 'external_url' | 'specific_page'
          expire_url: '',
          expire_page_id: '',
          align: 'center',
          number_color: '#0D0D0D',
          card_background: '#F3F3F3',
          radius: 8,
        },
        responsive: {},
      };
    case 'faq':
      return {
        id,
        type,
        props: {
          default_open_first: true,
          border_color: '#E7E7E7',
          items: [
            {
              id: makeElementId('faq'),
              question: isEs ? '¿Cuánto tiempo toma ver resultados?' : 'How long does it take to see results?',
              answer: isEs
                ? 'La mayoría de clientes nota mejoras en las primeras semanas al aplicar el método paso a paso.'
                : 'Most clients notice improvements within the first few weeks when applying the step-by-step method.',
              open_by_default: true,
            },
            {
              id: makeElementId('faq'),
              question: isEs ? '¿Necesito experiencia previa?' : 'Do I need prior experience?',
              answer: isEs
                ? 'No, te guiamos desde la base con plantillas y acompañamiento.'
                : 'No, we guide you from the fundamentals with templates and support.',
              open_by_default: false,
            },
          ] satisfies FaqItem[],
        },
        responsive: {},
      };
    case 'social_links':
      return {
        id,
        type,
        props: {
          mode: 'profile', // 'profile' | 'share'
          align: 'center',
          icon_size: 18,
          gap: 10,
          style: 'outline', // 'outline' | 'solid' | 'ghost'
          open_new_tab: true,
          items: [
            { id: makeElementId('soc'), network: 'facebook', url: '', enabled: true },
            { id: makeElementId('soc'), network: 'instagram', url: '', enabled: true },
            { id: makeElementId('soc'), network: 'whatsapp', url: '', enabled: true },
            { id: makeElementId('soc'), network: 'linkedin', url: '', enabled: false },
            { id: makeElementId('soc'), network: 'x', url: '', enabled: false },
          ] satisfies SocialLinkItem[],
        },
        responsive: {},
      };
  }
}

/**
 * Adaptadores seguros para proveedores de vídeo del Anexo C §6.2:
 * YouTube, Vimeo, Wistia, BitTurbo y Panda Video.
 * Nunca acepta esquemas javascript: ni HTML libre.
 */
export function resolveVideoEmbedUrl(
  provider: VideoProvider,
  rawUrl: string,
  options?: { controls?: boolean; autoplay?: boolean },
): { embedUrl: string | null; isDirectFile?: boolean } {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return { embedUrl: null };

  const controls = options?.controls !== false ? '1' : '0';
  const autoplay = options?.autoplay ? '1' : '0';

  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();

    if (provider === 'youtube') {
      let videoId = '';
      if (host.includes('youtu.be')) {
        videoId = parsed.pathname.replace('/', '').trim();
      } else if (parsed.searchParams.get('v')) {
        videoId = parsed.searchParams.get('v') ?? '';
      } else if (parsed.pathname.includes('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] ?? '';
      } else if (parsed.pathname.includes('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] ?? '';
      }
      if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return { embedUrl: null };
      const params = new URLSearchParams({ controls, autoplay });
      if (autoplay === '1') params.set('mute', '1');
      return { embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}` };
    }

    if (provider === 'vimeo') {
      const match = parsed.pathname.match(/\/(\d{5,15})/);
      if (!match) return { embedUrl: null };
      const params = new URLSearchParams({
        controls,
        autoplay,
        ...(autoplay === '1' ? { muted: '1' } : {}),
      });
      return { embedUrl: `https://player.vimeo.com/video/${match[1]}?${params.toString()}` };
    }

    if (provider === 'wistia') {
      const match =
        parsed.pathname.match(/\/medias\/([a-zA-Z0-9]{6,20})/) ||
        parsed.pathname.match(/\/iframe\/([a-zA-Z0-9]{6,20})/);
      if (!match) return { embedUrl: null };
      return { embedUrl: `https://fast.wistia.net/embed/iframe/${match[1]}` };
    }

    if (provider === 'panda_video' || provider === 'bitturbo') {
      if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(safe)) {
        return { embedUrl: safe, isDirectFile: true };
      }
      return { embedUrl: safe };
    }

    return { embedUrl: null };
  } catch {
    return { embedUrl: null };
  }
}

/**
 * Construye URL de compartir en redes sociales (Anexo C §6.2 y §23 #8).
 * Nota verificada: Instagram NO ofrece una URL pública de share-intent en web;
 * en modo compartir devuelve null para que el renderizador copie el enlace o abra el perfil.
 */
export function buildSocialShareUrl(
  network: SocialNetworkKey,
  pageUrl: string,
  profileUrl?: string,
): { href: string | null; action: 'open' | 'copy_link' } {
  const encoded = encodeURIComponent(pageUrl);
  switch (network) {
    case 'facebook':
      return {
        href: `https://www.facebook.com/sharer/sharer.php?u=${encoded}`,
        action: 'open',
      };
    case 'whatsapp':
      return {
        href: `https://wa.me/?text=${encoded}`,
        action: 'open',
      };
    case 'linkedin':
      return {
        href: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`,
        action: 'open',
      };
    case 'x':
      return {
        href: `https://twitter.com/intent/tweet?url=${encoded}`,
        action: 'open',
      };
    case 'instagram': {
      const safeProfile = profileUrl ? sanitizeExternalUrl(profileUrl) : null;
      if (safeProfile) {
        return { href: safeProfile, action: 'open' };
      }
      return { href: null, action: 'copy_link' };
    }
    case 'custom': {
      const safe = profileUrl ? sanitizeExternalUrl(profileUrl) : null;
      return safe ? { href: safe, action: 'open' } : { href: null, action: 'copy_link' };
    }
  }
}
