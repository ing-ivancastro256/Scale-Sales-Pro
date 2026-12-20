'use client';

import type {
  AppointmentType,
  Form,
  FormType,
  FunnelPage,
  JsonObject,
  LibraryResource,
  StylePreset,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  type PageDocument,
  type PageSettings,
} from '@/domain/builder/schema';
import { generateId, nowUtc } from '@/domain/ids';
import { dbGetAll } from '@/lib/db/indexeddb';
import { localRepositories } from '@/repositories/local';

export interface BuilderReferences {
  forms: Form[];
  appointmentTypes: AppointmentType[];
  stylePresets: StylePreset[];
  popups: LibraryResource[];
}

/**
 * Carga referencias vivas del tenant para los widgets Formulario SSP,
 * Calendario SSP, Botón pop-up y estilos globales (style_presets).
 */
export async function loadBuilderReferences(
  organizationId: string,
): Promise<BuilderReferences> {
  const [forms, appointmentTypes, stylePresets, allLibrary] = await Promise.all([
    localRepositories.forms.listByOrganization(organizationId),
    localRepositories.appointmentTypes.listByOrganization(organizationId),
    localRepositories.stylePresets.listByOrganization(organizationId),
    dbGetAll('library_resources'),
  ]);

  const popups = allLibrary.filter(
    (item) =>
      item.resource_type === 'popup' &&
      (item.is_system || item.organization_id === organizationId),
  );

  return { forms, appointmentTypes, stylePresets, popups };
}

/**
 * Persistencia del borrador de página en el constructor (Anexo C §11 y §19.1).
 * Guardar NUNCA publica: solo actualiza draft_content, settings y schema_version.
 */
export async function savePageDraft(
  page: FunnelPage,
  document: PageDocument,
  settings?: PageSettings,
  meta?: { name?: string; slug?: string },
): Promise<FunnelPage> {
  const nextDoc: PageDocument = settings
    ? { ...document, settings }
    : document;
  const updated: FunnelPage = {
    ...page,
    name: meta?.name?.trim() || page.name,
    slug: meta?.slug?.trim() || page.slug,
    draft_content: nextDoc as unknown as JsonObject,
    settings: (settings ?? page.settings) as unknown as JsonObject,
    schema_version: CURRENT_SCHEMA_VERSION,
    updated_at: nowUtc(),
  };
  return localRepositories.funnelPages.upsert(updated);
}

/**
 * Crea un formulario real en el módulo Formularios cuando se inserta
 * Formulario, Formulario inline o Formulario de dos pasos (Anexo C §5).
 */
export async function createLinkedFormForBuilder(
  organizationId: string,
  formType: Exclude<FormType, 'multi_step'>,
  locale: 'es' | 'en',
): Promise<Form> {
  const isEs = locale === 'es';
  const typeLabel =
    formType === 'inline'
      ? isEs
        ? 'Formulario inline'
        : 'Inline form'
      : formType === 'two_step'
        ? isEs
          ? 'Formulario 2 pasos'
          : 'Two-step form'
        : isEs
          ? 'Formulario'
          : 'Form';

  const now = nowUtc();
  const form: Form = {
    id: generateId(),
    organization_id: organizationId,
    name: `${typeLabel} ${new Date().toLocaleDateString(isEs ? 'es-ES' : 'en-US')}`,
    form_type: formType,
    status: 'draft',
    locale,
    definition: {
      fields: [
        { id: 'name', type: 'text', label: isEs ? 'Nombre completo' : 'Full name', required: true },
        { id: 'email', type: 'email', label: isEs ? 'Correo electrónico' : 'Email address', required: true },
      ],
    },
    scoring_rules: {},
    qualification_threshold: 0,
    on_submit: {
      unqualified_action: 'message',
      message: isEs ? 'Gracias, nos pondremos en contacto contigo.' : 'Thank you, we will be in touch.',
    },
    schema_version: 1,
    created_at: now,
    updated_at: now,
  };
  return localRepositories.forms.upsert(form);
}

/**
 * Guarda la configuración visual actual como estilo global reutilizable (`style_presets`).
 */
export async function saveGlobalStylePreset(
  organizationId: string,
  name: string,
  settings: PageSettings,
): Promise<StylePreset> {
  const now = nowUtc();
  const preset: StylePreset = {
    id: generateId(),
    organization_id: organizationId,
    name: name.trim(),
    colors: settings.colors as unknown as JsonObject,
    fonts: {
      body: settings.typography.body.font,
      heading: settings.typography.h1.font,
    },
    type_scale: settings.typography as unknown as JsonObject,
    created_at: now,
    updated_at: now,
  };
  return localRepositories.stylePresets.upsert(preset);
}
