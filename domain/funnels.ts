import type {
  Funnel,
  FunnelPage,
  FunnelPageType,
  TrackingEvent,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultPageSettings,
  type PageDocument,
} from '@/domain/builder/schema';
import { slugifyResourceName } from '@/domain/builder/library';
import { generateId } from '@/domain/ids';

export const FUNNEL_PAGE_TYPES: readonly FunnelPageType[] = [
  'landing',
  'vsl',
  'qualification',
  'scheduling',
  'thank_you',
  'custom',
] as const;

export type FunnelStatusFilter = 'all' | Funnel['status'];

export interface FunnelMetricsSummary {
  totalPages: number;
  publishedPages: number;
  draftPages: number;
  leadsCount: number;
  visitsCount: number;
  flowLabel: string;
}

export function buildUniqueSlug(
  desired: string,
  existingSlugs: Iterable<string>,
  fallback: string = 'item',
): string {
  const taken = new Set<string>();
  for (const s of existingSlugs) {
    taken.add(s.trim().toLowerCase());
  }
  const base = slugifyResourceName(desired || fallback) || fallback;
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function sortFunnelPages(pages: FunnelPage[]): FunnelPage[] {
  return [...pages].sort(
    (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  );
}

export function formatFunnelFlow(pages: FunnelPage[]): string {
  return sortFunnelPages(pages)
    .map((p) => p.name)
    .join(' → ');
}

export function reorderFunnelPages(
  pages: FunnelPage[],
  pageId: string,
  direction: 'up' | 'down',
): FunnelPage[] {
  const sorted = sortFunnelPages(pages);
  const idx = sorted.findIndex((p) => p.id === pageId);
  if (idx < 0) return sorted;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sorted.length) return sorted;

  const next = [...sorted];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next.map((page, position) => ({ ...page, position }));
}

export function reorderFunnelPagesByIds(
  pages: FunnelPage[],
  orderedIds: string[],
): FunnelPage[] {
  const byId = new Map<string, FunnelPage>();
  for (const p of pages) byId.set(p.id, p);

  const next: FunnelPage[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      next.push(found);
      byId.delete(id);
    }
  }
  // Keep any remaining pages appended deterministically
  for (const remaining of sortFunnelPages(Array.from(byId.values()))) {
    next.push(remaining);
  }
  return next.map((page, position) => ({ ...page, position }));
}

export function computeFunnelMetrics(
  funnel: Funnel,
  pages: FunnelPage[],
  trackingEvents: TrackingEvent[],
): FunnelMetricsSummary {
  const funnelPages = sortFunnelPages(pages.filter((p) => p.funnel_id === funnel.id));
  const publishedPages = funnelPages.filter((p) => p.status === 'published').length;
  const draftPages = funnelPages.length - publishedPages;

  const contactIds = new Set<string>();
  const visitKeys = new Set<string>();

  for (const ev of trackingEvents) {
    if (ev.funnel_id !== funnel.id) continue;
    if (ev.contact_id) contactIds.add(ev.contact_id);
    if (ev.event_name === 'page_view') {
      visitKeys.add(ev.session_id ?? ev.visitor_id ?? ev.id);
    }
  }

  return {
    totalPages: funnelPages.length,
    publishedPages,
    draftPages,
    leadsCount: contactIds.size,
    visitsCount: visitKeys.size,
    flowLabel: formatFunnelFlow(funnelPages),
  };
}

/**
 * Crea un documento JSON v1 inicial y limpio para una nueva página agregada desde B5.
 */
export function buildBlankPageDocument(
  pageName: string,
  pageType: FunnelPageType,
  locale: 'es' | 'en',
): PageDocument {
  const settings = createDefaultPageSettings(pageName);
  const headingByType: Record<FunnelPageType, { es: string; en: string }> = {
    landing: { es: 'Presenta tu propuesta de valor', en: 'Present your value proposition' },
    vsl: { es: 'Mira esta presentación breve', en: 'Watch this short presentation' },
    qualification: { es: 'Cuéntanos sobre tu negocio', en: 'Tell us about your business' },
    scheduling: { es: 'Agenda tu sesión estratégica', en: 'Book your strategy session' },
    thank_you: { es: '¡Gracias por registrarte!', en: 'Thank you for registering!' },
    custom: { es: pageName || 'Nueva página', en: pageName || 'New page' },
  };
  const bodyByType: Record<FunnelPageType, { es: string; en: string }> = {
    landing: {
      es: 'Personaliza esta sección desde el constructor visual.',
      en: 'Customize this section from the visual builder.',
    },
    vsl: {
      es: 'Agrega un vídeo y un botón de llamada a la acción debajo.',
      en: 'Add a video and a call-to-action button below.',
    },
    qualification: {
      es: 'Inserta un formulario SSP para calificar a tus prospectos.',
      en: 'Insert an SSP form to qualify your prospects.',
    },
    scheduling: {
      es: 'Conecta tu elemento Calendario SSP para recibir reservas.',
      en: 'Connect your SSP Calendar element to accept bookings.',
    },
    thank_you: {
      es: 'Revisa tu correo electrónico para ver los siguientes pasos.',
      en: 'Check your email for the next steps.',
    },
    custom: {
      es: 'Agrega secciones, columnas y elementos para diseñar esta página.',
      en: 'Add sections, columns, and elements to design this page.',
    },
  };
  const ctaByType: Record<FunnelPageType, { es: string; en: string }> = {
    landing: { es: 'Continuar', en: 'Continue' },
    vsl: { es: 'Ir al siguiente paso', en: 'Go to next step' },
    qualification: { es: 'Continuar', en: 'Continue' },
    scheduling: { es: 'Confirmar reserva', en: 'Confirm booking' },
    thank_you: { es: 'Volver al inicio', en: 'Back to start' },
    custom: { es: 'Continuar', en: 'Continue' },
  };

  const title = headingByType[pageType][locale];
  const body = bodyByType[pageType][locale];
  const cta = ctaByType[pageType][locale];

  return {
    schema_version: CURRENT_SCHEMA_VERSION,
    settings,
    sections: [
      {
        id: generateId(),
        type: 'section',
        props: {
          columns: 1,
          width_mode: 'boxed',
          max_width: 960,
          gap: 24,
          padding: { top: 64, right: 24, bottom: 64, left: 24 },
          background_color: '#FFFFFF',
          stack_on_mobile: true,
        },
        columns: [
          {
            id: generateId(),
            type: 'column',
            props: {
              width: 100,
              gap: 16,
              align: 'center',
              vertical_align: 'top',
            },
            children: [
              {
                id: generateId(),
                type: 'heading',
                props: {
                  level: 1,
                  text: title,
                  align: 'center',
                },
              },
              {
                id: generateId(),
                type: 'paragraph',
                props: {
                  text: body,
                  align: 'center',
                  color: '#5D5D5D',
                },
              },
              {
                id: generateId(),
                type: 'button',
                props: {
                  text: cta,
                  align: 'center',
                  action: { type: 'next_page' },
                },
              },
            ],
          },
        ],
      },
    ],
  };
}
