import type { FunnelPage, PageVersion } from '@/types/database';
import {
  isInnerColumnsNode,
  type ButtonAction,
  type ElementNode,
  type InnerColumnsNode,
  type PageDocument,
  type PageSettings,
} from './schema';

export type PublishWarningCode =
  | 'empty_seo_title'
  | 'button_missing_destination'
  | 'form_unlinked'
  | 'calendar_unlinked'
  | 'popup_missing';

export interface PublishWarning {
  code: PublishWarningCode;
  elementId?: string;
  elementLabel?: string;
}

export interface PublishCheckRefs {
  formIds: Set<string>;
  appointmentTypeIds: Set<string>;
  popupIds: Set<string>;
  siblingPageIds: Set<string>;
}

/** Versión mínima recomendada para autoguardado (Anexo C §13). */
export const AUTOSAVE_DEBOUNCE_MS = 3000;
export const AUTOSAVE_VERSION_THROTTLE_MS = 10 * 60 * 1000;
export const MAX_RETAINED_VERSIONS = 30;
export const AUTOSAVE_RETENTION_DAYS = 30;

function collectElements(doc: PageDocument): ElementNode[] {
  const result: ElementNode[] = [];
  const walkChildren = (items: Array<ElementNode | InnerColumnsNode>) => {
    for (const item of items) {
      if (isInnerColumnsNode(item)) {
        for (const ic of item.columns) walkChildren(ic.children);
      } else {
        result.push(item);
      }
    }
  };
  for (const section of doc.sections) {
    for (const col of section.columns) walkChildren(col.children);
  }
  return result;
}

export function collectReferencedResourceIds(doc: PageDocument): {
  formIds: string[];
  popupIds: string[];
  calendarIds: string[];
} {
  const formSet = new Set<string>();
  const popupSet = new Set<string>();
  const calendarSet = new Set<string>();

  for (const el of collectElements(doc)) {
    const props = el.props ?? {};
    if (
      (el.type === 'form' ||
        el.type === 'form_inline' ||
        el.type === 'form_two_step' ||
        el.type === 'form_ssp') &&
      typeof props.form_id === 'string' &&
      props.form_id.trim()
    ) {
      formSet.add(props.form_id.trim());
    } else if (
      el.type === 'popup_button' &&
      typeof props.popup_id === 'string' &&
      props.popup_id.trim()
    ) {
      popupSet.add(props.popup_id.trim());
    } else if (
      el.type === 'calendar_ssp' &&
      typeof props.appointment_type_id === 'string' &&
      props.appointment_type_id.trim()
    ) {
      calendarSet.add(props.appointment_type_id.trim());
    }
  }

  return {
    formIds: Array.from(formSet),
    popupIds: Array.from(popupSet),
    calendarIds: Array.from(calendarSet),
  };
}

function hasValidButtonDestination(
  action: ButtonAction | undefined,
  siblingPageIds: Set<string>,
): boolean {
  if (!action || typeof action.type !== 'string') return false;
  switch (action.type) {
    case 'next_page':
      return true;
    case 'specific_page':
      return Boolean(action.page_id && siblingPageIds.has(action.page_id));
    case 'external_url':
      return Boolean(typeof action.url === 'string' && action.url.trim());
    case 'anchor':
      return Boolean(typeof action.section_id === 'string' && action.section_id.trim());
    default:
      return false;
  }
}

/**
 * Validaciones previas a publicar (NO bloqueantes — Propuesta Anexo C §14):
 * botón sin destino, formulario o calendario sin enlazar, pop-up eliminado, título SEO vacío.
 */
export function validateBeforePublish(
  doc: PageDocument,
  settings: PageSettings,
  refs: PublishCheckRefs,
): PublishWarning[] {
  const warnings: PublishWarning[] = [];

  if (!settings.seo?.title?.trim()) {
    warnings.push({ code: 'empty_seo_title' });
  }

  for (const el of collectElements(doc)) {
    const props = el.props ?? {};
    if (el.type === 'button') {
      const action = props.action as ButtonAction | undefined;
      if (!hasValidButtonDestination(action, refs.siblingPageIds)) {
        warnings.push({
          code: 'button_missing_destination',
          elementId: el.id,
          elementLabel: typeof props.text === 'string' ? props.text : undefined,
        });
      }
    } else if (el.type === 'popup_button') {
      const popupId = typeof props.popup_id === 'string' ? props.popup_id.trim() : '';
      if (!popupId || !refs.popupIds.has(popupId)) {
        warnings.push({
          code: 'popup_missing',
          elementId: el.id,
          elementLabel: typeof props.text === 'string' ? props.text : undefined,
        });
      }
    } else if (
      el.type === 'form' ||
      el.type === 'form_inline' ||
      el.type === 'form_two_step' ||
      el.type === 'form_ssp'
    ) {
      const formId = typeof props.form_id === 'string' ? props.form_id.trim() : '';
      if (!formId || !refs.formIds.has(formId)) {
        warnings.push({
          code: 'form_unlinked',
          elementId: el.id,
        });
      }
    } else if (el.type === 'calendar_ssp') {
      const apptId =
        typeof props.appointment_type_id === 'string' ? props.appointment_type_id.trim() : '';
      if (!apptId || !refs.appointmentTypeIds.has(apptId)) {
        warnings.push({
          code: 'calendar_unlinked',
          elementId: el.id,
        });
      }
    }
  }

  return warnings;
}

/** Compara borrador actual frente al último snapshot publicado. */
export function buildComparableDocumentSignature(
  doc: PageDocument,
  settings: PageSettings,
): string {
  return JSON.stringify({
    sections: doc.sections,
    settings,
  });
}

export function hasUnpublishedDraftChanges(
  draftDoc: PageDocument,
  draftSettings: PageSettings,
  publishedSnapshotContent: unknown | null,
): boolean {
  if (!publishedSnapshotContent || typeof publishedSnapshotContent !== 'object') {
    return true;
  }
  const snap = publishedSnapshotContent as PageDocument;
  const snapSettings = snap.settings ?? draftSettings;
  const draftSig = buildComparableDocumentSignature(draftDoc, draftSettings);
  const pubSig = JSON.stringify({
    sections: Array.isArray(snap.sections) ? snap.sections : [],
    settings: snapSettings,
  });
  return draftSig !== pubSig;
}

/**
 * Decide si corresponde crear una nueva versión de tipo `autosave`
 * (máximo una cada 10 minutos de edición — Anexo C §13).
 */
export function shouldCreateAutosaveVersion(
  existingVersions: PageVersion[],
  nowMs: number = Date.now(),
): boolean {
  const latestAutosave = existingVersions.find((v) => v.source === 'autosave');
  if (!latestAutosave) return true;
  const latestMs = Date.parse(latestAutosave.created_at);
  if (!Number.isFinite(latestMs)) return true;
  return nowMs - latestMs >= AUTOSAVE_VERSION_THROTTLE_MS;
}

/**
 * Política de retención (Anexo A §2.6): conserva siempre las versiones `manual`
 * y `publish`, y compacta/elimina los `autosave` antiguos o excedentes (>30).
 */
export function computeVersionIdsToPrune(
  versions: PageVersion[],
  nowMs: number = Date.now(),
): string[] {
  const sorted = [...versions].sort(
    (a, b) => b.version_number - a.version_number || b.created_at.localeCompare(a.created_at),
  );
  const pruneIds = new Set<string>();
  const cutoffMs = nowMs - AUTOSAVE_RETENTION_DAYS * 24 * 60 * 60 * 1000;

  for (let i = 0; i < sorted.length; i += 1) {
    const v = sorted[i];
    if (v.source === 'manual' || v.source === 'publish') continue;
    const createdMs = Date.parse(v.created_at);
    const isOldAutosave = v.source === 'autosave' && Number.isFinite(createdMs) && createdMs < cutoffMs;
    if (isOldAutosave || i >= MAX_RETAINED_VERSIONS) {
      pruneIds.add(v.id);
    }
  }

  return Array.from(pruneIds);
}

/**
 * Remapea `form_id`, `popup_id` y desconecta `calendar_ssp` al importar/clonar un embudo
 * según la matriz del Anexo A §7.
 */
export function remapClonedDocumentReferences(
  doc: PageDocument,
  formIdMap: Map<string, string>,
  popupIdMap: Map<string, string>,
): { document: PageDocument; hasUnconnectedCalendar: boolean; hasForms: boolean } {
  const cloned = JSON.parse(JSON.stringify(doc)) as PageDocument;
  let hasUnconnectedCalendar = false;
  let hasForms = false;

  const walk = (items: Array<ElementNode | InnerColumnsNode>) => {
    for (const item of items) {
      if (isInnerColumnsNode(item)) {
        for (const ic of item.columns) walk(ic.children);
        continue;
      }
      const props = item.props ?? {};
      if (
        item.type === 'form' ||
        item.type === 'form_inline' ||
        item.type === 'form_two_step' ||
        item.type === 'form_ssp'
      ) {
        hasForms = true;
        if (typeof props.form_id === 'string' && formIdMap.has(props.form_id)) {
          props.form_id = formIdMap.get(props.form_id);
        } else {
          props.form_id = '';
        }
      } else if (item.type === 'popup_button') {
        if (typeof props.popup_id === 'string' && popupIdMap.has(props.popup_id)) {
          props.popup_id = popupIdMap.get(props.popup_id);
        } else {
          props.popup_id = '';
        }
      } else if (item.type === 'calendar_ssp') {
        hasUnconnectedCalendar = true;
        props.appointment_type_id = '';
      }
    }
  };

  for (const sec of cloned.sections) {
    for (const col of sec.columns) walk(col.children);
  }

  return { document: cloned, hasUnconnectedCalendar, hasForms };
}

/**
 * Remapea `action.page_id` de botones `specific_page` cuando se clonan las páginas de un embudo.
 */
export function remapSpecificPageLinks(
  doc: PageDocument,
  pageIdMap: Map<string, string>,
): PageDocument {
  const walk = (items: Array<ElementNode | InnerColumnsNode>) => {
    for (const item of items) {
      if (isInnerColumnsNode(item)) {
        for (const ic of item.columns) walk(ic.children);
        continue;
      }
      if (item.type === 'button') {
        const action = item.props?.action as ButtonAction | undefined;
        if (action && action.type === 'specific_page' && action.page_id) {
          const mapped = pageIdMap.get(action.page_id);
          item.props.action = { ...action, page_id: mapped ?? '' };
        }
      }
    }
  };
  for (const sec of doc.sections) {
    for (const col of sec.columns) walk(col.children);
  }
  return doc;
}

export function isShareExpired(expiresAt: string | null, nowMs: number = Date.now()): boolean {
  if (!expiresAt) return false;
  const ms = Date.parse(expiresAt);
  if (!Number.isFinite(ms)) return false;
  return ms < nowMs;
}

export function buildFunnelPageOrderLabel(pages: FunnelPage[]): string {
  return pages
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((p) => p.name)
    .join(' → ');
}
