import {
  CURRENT_SCHEMA_VERSION,
  createDefaultPageSettings,
  pageDocumentSchema,
  type PageDocument,
  type PageSettings,
} from './schema';

export type MigrationFn = (raw: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Record<number, MigrationFn> = {
  0: (raw) => ({
    ...raw,
    schema_version: 1,
    sections: Array.isArray(raw.sections) ? raw.sections : [],
  }),
};

export function normalizePageSettings(rawSettings: unknown, fallbackTitle = ''): PageSettings {
  const defaults = createDefaultPageSettings(fallbackTitle);
  if (!rawSettings || typeof rawSettings !== 'object') return defaults;
  const s = rawSettings as Partial<PageSettings>;

  return {
    seo: {
      title: typeof s.seo?.title === 'string' ? s.seo.title : defaults.seo.title,
      description:
        typeof s.seo?.description === 'string' ? s.seo.description : defaults.seo.description,
      share_image: s.seo?.share_image ?? null,
    },
    canvas: {
      mode: s.canvas?.mode === 'full' ? 'full' : 'boxed',
      max_width: typeof s.canvas?.max_width === 'number' ? s.canvas.max_width : defaults.canvas.max_width,
      padding: {
        top: s.canvas?.padding?.top ?? defaults.canvas.padding.top,
        right: s.canvas?.padding?.right ?? defaults.canvas.padding.right,
        bottom: s.canvas?.padding?.bottom ?? defaults.canvas.padding.bottom,
        left: s.canvas?.padding?.left ?? defaults.canvas.padding.left,
      },
    },
    background: {
      color: typeof s.background?.color === 'string' ? s.background.color : defaults.background.color,
      image: s.background?.image ?? null,
    },
    colors: {
      text: typeof s.colors?.text === 'string' ? s.colors.text : defaults.colors.text,
      text_secondary:
        typeof s.colors?.text_secondary === 'string'
          ? s.colors.text_secondary
          : defaults.colors.text_secondary,
      primary: typeof s.colors?.primary === 'string' ? s.colors.primary : defaults.colors.primary,
      primary_text:
        typeof s.colors?.primary_text === 'string'
          ? s.colors.primary_text
          : defaults.colors.primary_text,
    },
    typography: {
      body: { ...defaults.typography.body, ...(s.typography?.body ?? {}) },
      h1: { ...defaults.typography.h1, ...(s.typography?.h1 ?? {}) },
      h2: { ...defaults.typography.h2, ...(s.typography?.h2 ?? {}) },
      h3: { ...defaults.typography.h3, ...(s.typography?.h3 ?? {}) },
      h4: { ...defaults.typography.h4, ...(s.typography?.h4 ?? {}) },
    },
    borders: {
      radius: typeof s.borders?.radius === 'number' ? s.borders.radius : defaults.borders.radius,
    },
    tracking: s.tracking && typeof s.tracking === 'object' ? s.tracking : {},
  };
}

export function migratePageDocument(
  raw: unknown,
  rawSettings?: unknown,
  fallbackTitle = '',
): {
  document: PageDocument | null;
  settings: PageSettings;
  migratedFrom: number | null;
} {
  const settings = normalizePageSettings(rawSettings, fallbackTitle);
  if (!raw || typeof raw !== 'object') {
    return { document: null, settings, migratedFrom: null };
  }

  let working = { ...(raw as Record<string, unknown>) };
  const initialVersion =
    typeof working.schema_version === 'number' ? working.schema_version : 0;
  let currentVersion = initialVersion;

  while (currentVersion < CURRENT_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[currentVersion];
    if (!migrate) break;
    working = migrate(working);
    currentVersion += 1;
  }

  const parsed = pageDocumentSchema.safeParse(working);
  if (!parsed.success) {
    return { document: null, settings, migratedFrom: initialVersion };
  }

  const doc = parsed.data as unknown as PageDocument;
  return {
    document: { ...doc, settings: normalizePageSettings(doc.settings ?? rawSettings, fallbackTitle) },
    settings,
    migratedFrom: initialVersion !== CURRENT_SCHEMA_VERSION ? initialVersion : null,
  };
}
