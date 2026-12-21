import type { IntegrationProvider } from '@/types/database';
import { generateId } from './ids';

export type IntegrationCategory = 'email' | 'calendar' | 'pixels' | 'automation';

export interface ProviderConfigField {
  key: string;
  labelKey: string;
  placeholder: string;
  inputType: 'text' | 'url';
}

export interface IntegrationCatalogEntry {
  provider: IntegrationProvider;
  name: string;
  category: IntegrationCategory;
  summaryEs: string;
  summaryEn: string;
  mvpPendingNote?: boolean;
  requiresServerSecret: boolean;
  fields: ProviderConfigField[];
}

export const INTEGRATION_CATALOG: IntegrationCatalogEntry[] = [
  // Email marketing
  {
    provider: 'getresponse',
    name: 'GetResponse',
    category: 'email',
    summaryEs: 'Sincroniza leads y etiquetas con listas de GetResponse.',
    summaryEn: 'Sync leads and tags with GetResponse lists.',
    requiresServerSecret: true,
    fields: [
      { key: 'list_name', labelKey: 'listName', placeholder: 'leads-ssp', inputType: 'text' },
      { key: 'default_tag', labelKey: 'defaultTag', placeholder: 'ssp-funnel', inputType: 'text' },
    ],
  },
  {
    provider: 'activecampaign',
    name: 'ActiveCampaign',
    category: 'email',
    summaryEs: 'Envía contactos calificados y dispara automatizaciones.',
    summaryEn: 'Push qualified contacts and trigger automations.',
    requiresServerSecret: true,
    fields: [
      { key: 'account_url', labelKey: 'accountUrl', placeholder: 'https://mi-cuenta.api-us1.com', inputType: 'url' },
      { key: 'list_name', labelKey: 'listName', placeholder: 'Main List', inputType: 'text' },
    ],
  },
  {
    provider: 'kit',
    name: 'Kit (ConvertKit)',
    category: 'email',
    summaryEs: 'Conecta formularios de captura con secuencias y etiquetas.',
    summaryEn: 'Connect capture forms to sequences and tags.',
    requiresServerSecret: true,
    fields: [
      { key: 'form_ref', labelKey: 'formRef', placeholder: 'ssp-capture', inputType: 'text' },
      { key: 'default_tag', labelKey: 'defaultTag', placeholder: 'lead', inputType: 'text' },
    ],
  },
  {
    provider: 'mailerlite',
    name: 'MailerLite',
    category: 'email',
    summaryEs: 'Agrega suscriptores a grupos y automatizaciones.',
    summaryEn: 'Add subscribers to groups and automations.',
    requiresServerSecret: true,
    fields: [
      { key: 'group_name', labelKey: 'groupName', placeholder: 'Prospectos SSP', inputType: 'text' },
    ],
  },
  {
    provider: 'brevo',
    name: 'Brevo',
    category: 'email',
    summaryEs: 'Envía leads a listas y campañas de seguimiento en Brevo.',
    summaryEn: 'Send leads to Brevo lists and follow-up campaigns.',
    requiresServerSecret: true,
    fields: [
      { key: 'list_name', labelKey: 'listName', placeholder: 'SSP Leads', inputType: 'text' },
      { key: 'sender_name', labelKey: 'senderName', placeholder: 'Equipo Comercial', inputType: 'text' },
    ],
  },
  // Calendar & Meetings
  {
    provider: 'google_calendar',
    name: 'Google Calendar',
    category: 'calendar',
    summaryEs: 'Sincroniza disponibilidad y evita conflictos con eventos externos.',
    summaryEn: 'Sync availability and prevent conflicts with external events.',
    requiresServerSecret: true,
    mvpPendingNote: true,
    fields: [
      { key: 'calendar_label', labelKey: 'calendarLabel', placeholder: 'Principal', inputType: 'text' },
    ],
  },
  {
    provider: 'google_meet',
    name: 'Google Meet',
    category: 'calendar',
    summaryEs: 'Genera enlaces automáticos de videollamada al confirmar citas.',
    summaryEn: 'Generate automatic video links when appointments are booked.',
    requiresServerSecret: true,
    mvpPendingNote: true,
    fields: [
      { key: 'default_note', labelKey: 'meetingNote', placeholder: 'Sesión estratégica SSP', inputType: 'text' },
    ],
  },
  {
    provider: 'zoom',
    name: 'Zoom',
    category: 'calendar',
    summaryEs: 'Crea salas de reunión para sesiones 1:1 y llamadas de venta.',
    summaryEn: 'Create meeting rooms for 1:1 sessions and sales calls.',
    requiresServerSecret: true,
    mvpPendingNote: true,
    fields: [
      { key: 'default_note', labelKey: 'meetingNote', placeholder: 'Reunión Zoom SSP', inputType: 'text' },
    ],
  },
  // Pixels & Analytics
  {
    provider: 'meta_pixel',
    name: 'Meta Pixel',
    category: 'pixels',
    summaryEs: 'Dispara eventos de vista, lead y compra en páginas públicas (Fase B).',
    summaryEn: 'Fire view, lead, and purchase events on live public pages (Phase B).',
    requiresServerSecret: false,
    fields: [
      { key: 'pixel_id', labelKey: 'pixelId', placeholder: '123456789012345', inputType: 'text' },
    ],
  },
  {
    provider: 'google_analytics',
    name: 'Google Analytics 4',
    category: 'pixels',
    summaryEs: 'Envía métricas de embudo y conversiones a tu propiedad GA4 (Fase B).',
    summaryEn: 'Send funnel and conversion metrics to your GA4 property (Phase B).',
    requiresServerSecret: false,
    fields: [
      { key: 'measurement_id', labelKey: 'measurementId', placeholder: 'G-XXXXXXXXXX', inputType: 'text' },
    ],
  },
  // Automation
  {
    provider: 'zapier',
    name: 'Zapier',
    category: 'automation',
    summaryEs: 'Envía leads, citas y ventas hacia miles de apps con webhooks.',
    summaryEn: 'Route leads, bookings, and sales to thousands of apps via webhooks.',
    requiresServerSecret: true,
    fields: [
      { key: 'workflow_label', labelKey: 'workflowLabel', placeholder: 'Nuevo lead → CRM externo', inputType: 'text' },
    ],
  },
  {
    provider: 'make',
    name: 'Make',
    category: 'automation',
    summaryEs: 'Conecta escenarios de Make ante eventos comerciales de SSP.',
    summaryEn: 'Trigger Make scenarios from SSP commercial events.',
    requiresServerSecret: true,
    fields: [
      { key: 'workflow_label', labelKey: 'workflowLabel', placeholder: 'Escenario Make SSP', inputType: 'text' },
    ],
  },
  {
    provider: 'n8n',
    name: 'n8n',
    category: 'automation',
    summaryEs: 'Automatiza flujos propios con webhooks salientes hacia n8n.',
    summaryEn: 'Automate self-hosted workflows with outbound webhooks to n8n.',
    requiresServerSecret: true,
    fields: [
      { key: 'workflow_label', labelKey: 'workflowLabel', placeholder: 'Workflow n8n', inputType: 'text' },
    ],
  },
];

export const VIDEO_EMBED_PROVIDERS = [
  'YouTube',
  'Vimeo',
  'Wistia',
  'Bitturbo',
  'Panda Video',
] as const;

export const OUTBOUND_WEBHOOK_EVENTS = [
  'contact_created',
  'form_submitted',
  'qualification_completed',
  'appointment_booked',
  'appointment_cancelled',
  'sale_won',
  'payment_received',
] as const;

export const API_KEY_SCOPES = [
  'contacts:read',
  'contacts:write',
  'appointments:read',
  'sales:read',
  'webhooks:manage',
] as const;

export function normalizeDomainInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');
}

export function validateDomainSyntax(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  if (!domain.includes('.')) return false;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(domain);
}

export function validateHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function generateVerificationToken(): string {
  return `ssp-verify-${generateId().replace(/-/g, '').slice(0, 16)}`;
}

export interface DnsRecordHint {
  type: 'CNAME' | 'TXT';
  host: string;
  value: string;
}

export function buildDnsRecords(domain: string, token: string): DnsRecordHint[] {
  const parts = domain.split('.');
  const isApex = parts.length <= 2;
  return [
    {
      type: 'TXT',
      host: isApex ? '_ssp-verify' : `_ssp-verify.${parts.slice(0, -2).join('.')}`,
      value: token,
    },
    {
      type: 'CNAME',
      host: isApex ? '@' : parts.slice(0, -2).join('.'),
      value: 'cname.scalesalespro.app',
    },
  ];
}

export function renderEmailTemplatePreview(
  template: string,
  variables: Record<string, string>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    return variables[key] ?? match;
  });
}

export function buildSimulatedApiKeyMeta(): {
  previewDisplay: string;
  last4: string;
  keyHash: string;
} {
  const randomTail = generateId().replace(/-/g, '').slice(0, 4);
  const fullHash = `sim_sha256_${generateId().replace(/-/g, '')}`;
  return {
    previewDisplay: `ssp_live_••••••••${randomTail}`,
    last4: randomTail,
    keyHash: fullHash,
  };
}
