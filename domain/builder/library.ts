import type { FunnelPageType, LibraryResource } from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultPageSettings,
  type PageDocument,
  type PageSettings,
  type SectionNode,
} from './schema';
import type { CatalogElementType } from './catalog';
import { cloneSectionWithNewIds } from './operations';
import { generateId } from '@/domain/ids';

/**
 * Propuesta (Anexo C pendiente #11): elementos permitidos dentro de un pop-up.
 * Se excluye `popup_button` para impedir pop-ups anidados (fuera de alcance MVP).
 */
export const POPUP_ALLOWED_ELEMENT_TYPES: readonly CatalogElementType[] = [
  'heading',
  'paragraph',
  'bullet_list',
  'rich_text',
  'image',
  'video',
  'audio',
  'icon',
  'button',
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
] as const;

export type PopupSize = 'sm' | 'md' | 'lg';

export interface PopupSettings {
  size: PopupSize;
  backdrop_color: string;
  close_on_backdrop: boolean;
  close_on_escape: boolean;
  show_close_button: boolean;
  border_radius: number;
  background_color: string;
}

export const DEFAULT_POPUP_SETTINGS: PopupSettings = {
  size: 'md',
  backdrop_color: 'rgba(13, 13, 13, 0.55)',
  close_on_backdrop: true,
  close_on_escape: true,
  show_close_button: true,
  border_radius: 12,
  background_color: '#FFFFFF',
};

export function normalizePopupSettings(raw: unknown): PopupSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_POPUP_SETTINGS };
  const obj = raw as Record<string, unknown>;
  const size: PopupSize =
    obj.size === 'sm' || obj.size === 'md' || obj.size === 'lg'
      ? obj.size
      : DEFAULT_POPUP_SETTINGS.size;
  return {
    size,
    backdrop_color:
      typeof obj.backdrop_color === 'string' && obj.backdrop_color.trim()
        ? obj.backdrop_color
        : DEFAULT_POPUP_SETTINGS.backdrop_color,
    close_on_backdrop:
      typeof obj.close_on_backdrop === 'boolean'
        ? obj.close_on_backdrop
        : DEFAULT_POPUP_SETTINGS.close_on_backdrop,
    close_on_escape:
      typeof obj.close_on_escape === 'boolean'
        ? obj.close_on_escape
        : DEFAULT_POPUP_SETTINGS.close_on_escape,
    show_close_button:
      typeof obj.show_close_button === 'boolean'
        ? obj.show_close_button
        : DEFAULT_POPUP_SETTINGS.show_close_button,
    border_radius:
      typeof obj.border_radius === 'number' && Number.isFinite(obj.border_radius)
        ? Math.max(0, Math.min(32, obj.border_radius))
        : DEFAULT_POPUP_SETTINGS.border_radius,
    background_color:
      typeof obj.background_color === 'string' && obj.background_color.trim()
        ? obj.background_color
        : DEFAULT_POPUP_SETTINGS.background_color,
  };
}

export function getPopupMaxWidthPx(size: PopupSize): number {
  if (size === 'sm') return 420;
  if (size === 'lg') return 780;
  return 580;
}

export interface FunnelTemplatePageEntry {
  key: string;
  name: string;
  page_type: FunnelPageType;
  slug: string;
  description?: string;
  content: PageDocument;
  settings: PageSettings;
}

export interface FunnelTemplateContent {
  schema_version: number;
  pages: FunnelTemplatePageEntry[];
}

export function parseFunnelTemplateContent(resource: LibraryResource): FunnelTemplatePageEntry[] {
  const raw = resource.content as Record<string, unknown> | null;
  if (!raw || !Array.isArray(raw.pages)) return [];
  const entries: FunnelTemplatePageEntry[] = [];
  for (const item of raw.pages) {
    if (!item || typeof item !== 'object') continue;
    const page = item as Record<string, unknown>;
    if (typeof page.key !== 'string' || typeof page.name !== 'string') continue;
    const doc = page.content as PageDocument | undefined;
    if (!doc || !Array.isArray(doc.sections)) continue;
    const settings =
      page.settings && typeof page.settings === 'object'
        ? (page.settings as PageSettings)
        : doc.settings ?? createDefaultPageSettings(page.name);
    entries.push({
      key: page.key,
      name: page.name,
      page_type: (typeof page.page_type === 'string' ? page.page_type : 'custom') as FunnelPageType,
      slug: typeof page.slug === 'string' && page.slug.trim() ? page.slug : page.key,
      description: typeof page.description === 'string' ? page.description : undefined,
      content: doc,
      settings,
    });
  }
  return entries;
}

/** Clona un árbol JSON plano evitando referencias compartidas. */
function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Elimina cualquier campo operativo potencialmente adjunto y clona
 * la configuración visual para guardar una plantilla o bloque limpio.
 * (Anexo C §15: nunca contacts, citas, ventas, estadísticas.)
 */
export function sanitizeSettingsForLibrary(settings: PageSettings, fallbackTitle?: string): PageSettings {
  const base = createDefaultPageSettings(fallbackTitle ?? settings.seo?.title ?? '');
  return {
    seo: {
      title: settings.seo?.title ?? base.seo.title,
      description: settings.seo?.description ?? base.seo.description,
      share_image: settings.seo?.share_image ?? base.seo.share_image,
    },
    canvas: deepClone(settings.canvas ?? base.canvas),
    background: deepClone(settings.background ?? base.background),
    colors: deepClone(settings.colors ?? base.colors),
    typography: deepClone(settings.typography ?? base.typography),
    borders: deepClone(settings.borders ?? base.borders),
    tracking: {},
  };
}

/**
 * Regla general Anexo C §15: al insertar una plantilla o bloque se crea una
 * copia independiente con nuevos IDs para que editarla no altere el original.
 */
export function clonePageDocumentForInsert(
  sourceDoc: PageDocument,
  overrideSettings?: PageSettings,
): PageDocument {
  const cloned = deepClone(sourceDoc);
  const nextSettings = overrideSettings
    ? sanitizeSettingsForLibrary(overrideSettings)
    : cloned.settings
      ? sanitizeSettingsForLibrary(cloned.settings)
      : createDefaultPageSettings('');
  return {
    schema_version: CURRENT_SCHEMA_VERSION,
    settings: nextSettings,
    sections: Array.isArray(cloned.sections)
      ? cloned.sections.map((section) => cloneSectionWithNewIds(section))
      : [],
  };
}

export function cloneSectionBlockForInsert(sourceSection: SectionNode): SectionNode {
  return cloneSectionWithNewIds(deepClone(sourceSection));
}

export function extractBlockSection(resource: LibraryResource): SectionNode | null {
  const raw = resource.content as Record<string, unknown> | null;
  if (!raw) return null;
  if (raw.type === 'section' && Array.isArray(raw.columns)) {
    return raw as unknown as SectionNode;
  }
  if (Array.isArray(raw.sections) && raw.sections.length > 0) {
    const first = raw.sections[0] as Record<string, unknown> | undefined;
    if (first && first.type === 'section' && Array.isArray(first.columns)) {
      return first as unknown as SectionNode;
    }
  }
  return null;
}

export function extractPageDocumentFromResource(
  resource: LibraryResource,
): PageDocument | null {
  const raw = resource.content as Record<string, unknown> | null;
  if (!raw) return null;
  if (Array.isArray(raw.sections)) {
    return {
      schema_version:
        typeof raw.schema_version === 'number' ? raw.schema_version : CURRENT_SCHEMA_VERSION,
      settings:
        raw.settings && typeof raw.settings === 'object'
          ? (raw.settings as PageSettings)
          : createDefaultPageSettings(resource.name),
      sections: raw.sections as SectionNode[],
    };
  }
  return null;
}

export function createEmptyPopupDocument(locale: 'es' | 'en'): PageDocument {
  const isEs = locale === 'es';
  return {
    schema_version: CURRENT_SCHEMA_VERSION,
    settings: createDefaultPageSettings(isEs ? 'Pop-up' : 'Pop-up'),
    sections: [
      {
        id: `sec_${generateId().slice(0, 8)}`,
        type: 'section',
        props: {
          columns: 1,
          width_mode: 'full',
          max_width: 560,
          padding: { top: 28, right: 24, bottom: 28, left: 24 },
          background_color: '#FFFFFF',
        },
        columns: [
          {
            id: `col_${generateId().slice(0, 8)}`,
            type: 'column',
            props: { width: 100, align: 'center', gap: 12 },
            children: [
              {
                id: `el_${generateId().slice(0, 8)}`,
                type: 'heading',
                props: {
                  text: isEs ? 'Recibe tu guía gratuita' : 'Get your free guide',
                  level: 2,
                  align: 'center',
                },
              },
              {
                id: `el_${generateId().slice(0, 8)}`,
                type: 'paragraph',
                props: {
                  text: isEs
                    ? 'Completa tus datos para enviarte el acceso al instante.'
                    : 'Enter your details below and we will send instant access.',
                  align: 'center',
                },
              },
              {
                id: `el_${generateId().slice(0, 8)}`,
                type: 'form_ssp',
                props: {
                  form_id: '',
                  align: 'center',
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

export function slugifyResourceName(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `embudo-${generateId().slice(0, 6)}`
  );
}
