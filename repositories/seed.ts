'use client';

import type {
  Appointment,
  AppointmentType,
  Attribution,
  AvailabilityRule,
  CardLink,
  Contact,
  ContactEvent,
  ContactStatus,
  EmailTemplate,
  EntitlementKey,
  Form,
  Funnel,
  FunnelPage,
  FunnelPageType,
  LocalAuthAccount,
  Opportunity,
  Organization,
  OrganizationMember,
  Pipeline,
  PipelineStage,
  Plan,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  Profile,
  Sale,
  SalePayment,
  StylePreset,
  Subscription,
  SupportedLocale,
  TrackingEvent,
  TrackingSession,
  VirtualCard,
  Visitor,
} from '@/types/database';
import { dbCount, dbPutMany, localAuthPut } from '@/lib/db/indexeddb';
import { localPrefsStore } from '@/lib/db/local-storage';
import { localSimulatedHash, nowUtc } from '@/domain/ids';
import { ensureSystemLibrarySeeded } from './library-seed';

export const SEED_VERSION = '2026-12-19-b0-v1';

// Identificadores estables para la semilla (UUIDs v4 fijos)
export const SEED_IDS = {
  planFree: '10000000-0000-4000-8000-000000000001',
  planStarter: '10000000-0000-4000-8000-000000000002',
  planPro: '10000000-0000-4000-8000-000000000003',
  priceStarterMonth: '11000000-0000-4000-8000-000000000001',
  priceStarterYear: '11000000-0000-4000-8000-000000000002',
  priceProMonth: '11000000-0000-4000-8000-000000000003',
  priceProYear: '11000000-0000-4000-8000-000000000004',
  offerStarterActivation: '12000000-0000-4000-8000-000000000001',

  demoUserId: '20000000-0000-4000-8000-000000000001',
  demoOrgId: '30000000-0000-4000-8000-000000000001',
  demoMemberId: '31000000-0000-4000-8000-000000000001',
  demoSubId: '32000000-0000-4000-8000-000000000001',
  demoStylePresetId: '33000000-0000-4000-8000-000000000001',

  demoPipelineId: '40000000-0000-4000-8000-000000000001',
  demoCardId: '50000000-0000-4000-8000-000000000001',
  demoFunnelId: '60000000-0000-4000-8000-000000000001',
  demoFormId: '70000000-0000-4000-8000-000000000001',
  demoAppointmentTypeId: '80000000-0000-4000-8000-000000000001',
} as const;

export const DEMO_CREDENTIALS = {
  email: 'elena@scalesales.demo',
  password: 'demo1234',
} as const;

function buildEntitlements(): PlanEntitlement[] {
  const ts = nowUtc();
  const rows: Array<{
    plan_id: string;
    key: EntitlementKey;
    value_int?: number | null;
    value_bool?: boolean | null;
    is_unlimited?: boolean;
  }> = [
    // Numeric limits (Anexo A §4)
    { plan_id: SEED_IDS.planFree, key: 'max_funnels', value_int: 1 },
    { plan_id: SEED_IDS.planStarter, key: 'max_funnels', value_int: 5 },
    { plan_id: SEED_IDS.planPro, key: 'max_funnels', is_unlimited: true },

    { plan_id: SEED_IDS.planFree, key: 'max_contacts', value_int: 500 },
    { plan_id: SEED_IDS.planStarter, key: 'max_contacts', value_int: 5000 },
    { plan_id: SEED_IDS.planPro, key: 'max_contacts', value_int: 25000 },

    { plan_id: SEED_IDS.planFree, key: 'max_pages', value_int: 3 },
    { plan_id: SEED_IDS.planStarter, key: 'max_pages', value_int: 15 },
    { plan_id: SEED_IDS.planPro, key: 'max_pages', is_unlimited: true },

    { plan_id: SEED_IDS.planFree, key: 'max_forms', value_int: 1 },
    { plan_id: SEED_IDS.planStarter, key: 'max_forms', value_int: 5 },
    { plan_id: SEED_IDS.planPro, key: 'max_forms', is_unlimited: true },

    { plan_id: SEED_IDS.planFree, key: 'max_custom_domains', value_int: 0 },
    { plan_id: SEED_IDS.planStarter, key: 'max_custom_domains', value_int: 1 },
    { plan_id: SEED_IDS.planPro, key: 'max_custom_domains', value_int: 5 },

    { plan_id: SEED_IDS.planFree, key: 'max_users', value_int: 1 },
    { plan_id: SEED_IDS.planStarter, key: 'max_users', value_int: 1 },
    { plan_id: SEED_IDS.planPro, key: 'max_users', value_int: 5 },

    // Boolean features
    { plan_id: SEED_IDS.planFree, key: 'can_remove_card_badge', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'can_remove_card_badge', value_bool: true },
    { plan_id: SEED_IDS.planPro, key: 'can_remove_card_badge', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'advanced_forms', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'advanced_forms', value_bool: true },
    { plan_id: SEED_IDS.planPro, key: 'advanced_forms', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_kanban', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_kanban', value_bool: true },
    { plan_id: SEED_IDS.planPro, key: 'crm_kanban', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_notes_activities_tags', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_notes_activities_tags', value_bool: true },
    { plan_id: SEED_IDS.planPro, key: 'crm_notes_activities_tags', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_opportunities_sales', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_opportunities_sales', value_bool: true },
    { plan_id: SEED_IDS.planPro, key: 'crm_opportunities_sales', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_payments', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_payments', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_payments', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_customer_journey', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_customer_journey', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_customer_journey', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_multiple_pipelines', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_multiple_pipelines', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_multiple_pipelines', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_custom_fields', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_custom_fields', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_custom_fields', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_assignment', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_assignment', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_assignment', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_saved_views', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_saved_views', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_saved_views', value_bool: true },

    { plan_id: SEED_IDS.planFree, key: 'crm_reports', value_bool: false },
    { plan_id: SEED_IDS.planStarter, key: 'crm_reports', value_bool: false },
    { plan_id: SEED_IDS.planPro, key: 'crm_reports', value_bool: true },

    // Reserved AI credits
    { plan_id: SEED_IDS.planFree, key: 'ai_credits_monthly', value_int: 0 },
    { plan_id: SEED_IDS.planStarter, key: 'ai_credits_monthly', value_int: 0 },
    { plan_id: SEED_IDS.planPro, key: 'ai_credits_monthly', value_int: 0 },
  ];

  return rows.map((row, idx) => ({
    id: `13000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    plan_id: row.plan_id,
    key: row.key,
    value_int: row.value_int ?? null,
    value_bool: row.value_bool ?? null,
    value_text: null,
    is_unlimited: Boolean(row.is_unlimited),
    created_at: ts,
    updated_at: ts,
  }));
}

export async function seedGlobalData(): Promise<void> {
  const ts = nowUtc();

  const locales: SupportedLocale[] = [
    {
      code: 'es',
      name: 'Spanish',
      native_name: 'Español',
      is_enabled: true,
      is_default: true,
      text_direction: 'ltr',
    },
    {
      code: 'en',
      name: 'English',
      native_name: 'English',
      is_enabled: true,
      is_default: false,
      text_direction: 'ltr',
    },
  ];

  const plans: Plan[] = [
    {
      id: SEED_IDS.planFree,
      code: 'free',
      name: 'FREE',
      sort_order: 1,
      is_public: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: SEED_IDS.planStarter,
      code: 'starter',
      name: 'STARTER',
      sort_order: 2,
      is_public: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: SEED_IDS.planPro,
      code: 'pro',
      name: 'PRO',
      sort_order: 3,
      is_public: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
  ];

  const prices: PlanPrice[] = [
    {
      id: SEED_IDS.priceStarterMonth,
      plan_id: SEED_IDS.planStarter,
      billing_interval: 'month',
      amount_cents: 2900,
      currency: 'USD',
      payment_provider: 'hotmart',
      external_offer_id: 'starter-monthly',
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: SEED_IDS.priceStarterYear,
      plan_id: SEED_IDS.planStarter,
      billing_interval: 'year',
      amount_cents: 29000,
      currency: 'USD',
      payment_provider: 'hotmart',
      external_offer_id: 'starter-annual',
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: SEED_IDS.priceProMonth,
      plan_id: SEED_IDS.planPro,
      billing_interval: 'month',
      amount_cents: 7900,
      currency: 'USD',
      payment_provider: 'hotmart',
      external_offer_id: 'pro-monthly',
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: SEED_IDS.priceProYear,
      plan_id: SEED_IDS.planPro,
      billing_interval: 'year',
      amount_cents: 79000,
      currency: 'USD',
      payment_provider: 'hotmart',
      external_offer_id: 'pro-annual',
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
  ];

  const offers: PlanOffer[] = [
    {
      id: SEED_IDS.offerStarterActivation,
      plan_id: SEED_IDS.planStarter,
      code: 'activation_3m',
      offer_amount_cents: 2000,
      duration_months: 3,
      then_price_id: SEED_IDS.priceStarterMonth,
      own_sales_only: true,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    },
  ];

  const emailTemplates: EmailTemplate[] = [
    {
      id: '14000000-0000-4000-8000-000000000001',
      organization_id: null,
      template_key: 'appointment_confirmation',
      locale: 'es',
      translation_group_id: '14100000-0000-4000-8000-000000000001',
      subject: 'Tu cita está confirmada',
      body: 'Hola {{first_name}}, confirmamos tu sesión "{{appointment_type}}" para el {{starts_at}}.',
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: '14000000-0000-4000-8000-000000000002',
      organization_id: null,
      template_key: 'appointment_confirmation',
      locale: 'en',
      translation_group_id: '14100000-0000-4000-8000-000000000001',
      subject: 'Your appointment is confirmed',
      body: 'Hi {{first_name}}, your "{{appointment_type}}" session is confirmed for {{starts_at}}.',
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: '14000000-0000-4000-8000-000000000003',
      organization_id: null,
      template_key: 'appointment_canceled',
      locale: 'es',
      translation_group_id: '14100000-0000-4000-8000-000000000002',
      subject: 'Tu cita fue cancelada',
      body: 'Hola {{first_name}}, tu sesión "{{appointment_type}}" fue cancelada.',
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: '14000000-0000-4000-8000-000000000004',
      organization_id: null,
      template_key: 'appointment_canceled',
      locale: 'en',
      translation_group_id: '14100000-0000-4000-8000-000000000002',
      subject: 'Your appointment was canceled',
      body: 'Hi {{first_name}}, your "{{appointment_type}}" session has been canceled.',
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
  ];

  await Promise.all([
    dbPutMany('supported_locales', locales),
    dbPutMany('plans', plans),
    dbPutMany('plan_prices', prices),
    dbPutMany('plan_offers', offers),
    dbPutMany('plan_entitlements', buildEntitlements()),
    dbPutMany('email_templates', emailTemplates),
  ]);
}

function isoDaysAgo(daysAgo: number, hourUtc = 14): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

function isoDaysAhead(daysAhead: number, hourUtc = 15): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

export function buildDefaultStylePreset(organizationId: string, id: string): StylePreset {
  const ts = nowUtc();
  // Estilo por defecto siguiendo Anexo B §9 (ScaleV3 confirmado por Ivan)
  return {
    id,
    organization_id: organizationId,
    name: 'Default ScaleV3 Clean',
    colors: {
      background: '#FFFFFF',
      text: '#0D0D0D',
      text_secondary: '#5D5D5D',
      primary: '#181818',
      primary_text: '#FFFFFF',
    },
    fonts: {
      body: 'Inter',
      heading: 'Inter',
    },
    type_scale: {
      body: 16,
      h1: 40,
      h2: 30,
      h3: 22,
      h4: 18,
      radius: 8,
    },
    created_at: ts,
    updated_at: ts,
  };
}

export function buildDefaultPipelineAndStages(
  organizationId: string,
  pipelineId: string,
  locale: 'es' | 'en',
): { pipeline: Pipeline; stages: PipelineStage[] } {
  const ts = nowUtc();
  const labels =
    locale === 'es'
      ? {
          name: 'Pipeline principal',
          new: 'Nuevo',
          contacted: 'Contactado',
          qualified: 'Calificado',
          appointment_scheduled: 'Cita agendada',
          no_show: 'No asistió',
          won: 'Ganado',
          lost: 'Perdido',
        }
      : {
          name: 'Main Pipeline',
          new: 'New',
          contacted: 'Contacted',
          qualified: 'Qualified',
          appointment_scheduled: 'Booked',
          no_show: 'No-show',
          won: 'Won',
          lost: 'Lost',
        };

  const defs: Array<{ key: ContactStatus; name: string; color: string; is_won?: boolean; is_lost?: boolean }> = [
    { key: 'new', name: labels.new, color: '#0169CC' },
    { key: 'contacted', name: labels.contacted, color: '#5D5D5D' },
    { key: 'qualified', name: labels.qualified, color: '#0169CC' },
    { key: 'appointment_scheduled', name: labels.appointment_scheduled, color: '#00692A' },
    { key: 'no_show', name: labels.no_show, color: '#923B0F' },
    { key: 'won', name: labels.won, color: '#00692A', is_won: true },
    { key: 'lost', name: labels.lost, color: '#911E1B', is_lost: true },
  ];

  const pipeline: Pipeline = {
    id: pipelineId,
    organization_id: organizationId,
    name: labels.name,
    is_default: true,
    created_at: ts,
    updated_at: ts,
  };

  const stages: PipelineStage[] = defs.map((d, idx) => ({
    id: `${pipelineId.slice(0, 24)}${String(idx + 1).padStart(12, '0')}`,
    organization_id: organizationId,
    pipeline_id: pipelineId,
    name: d.name,
    key: d.key,
    position: idx,
    color: d.color,
    is_won: Boolean(d.is_won),
    is_lost: Boolean(d.is_lost),
    created_at: ts,
    updated_at: ts,
  }));

  return { pipeline, stages };
}

export async function seedDemoAccountData(): Promise<void> {
  const ts = nowUtc();
  const orgId = SEED_IDS.demoOrgId;
  const userId = SEED_IDS.demoUserId;

  const authAccount: LocalAuthAccount = {
    id: userId,
    email: DEMO_CREDENTIALS.email,
    password_hash: localSimulatedHash(DEMO_CREDENTIALS.password),
    onboarding_completed: true,
    created_at: isoDaysAgo(28),
  };

  const profile: Profile = {
    id: userId,
    email: DEMO_CREDENTIALS.email,
    full_name: 'Elena Morales',
    avatar_path: null,
    timezone: 'America/Lima',
    created_at: isoDaysAgo(28),
    updated_at: ts,
  };

  const org: Organization = {
    id: orgId,
    name: 'Elena Morales Coaching',
    slug: 'elena-morales-coaching',
    status: 'active',
    locale: 'es',
    default_timezone: 'America/Lima',
    default_currency: 'USD',
    plan_id: SEED_IDS.planFree,
    referred_by_affiliate_id: null,
    referral_code_used: null,
    brand_name: null,
    brand_logo_path: null,
    brand_primary_color: null,
    created_at: isoDaysAgo(28),
    updated_at: ts,
  };

  const member: OrganizationMember = {
    id: SEED_IDS.demoMemberId,
    organization_id: orgId,
    user_id: userId,
    role: 'owner',
    status: 'active',
    invited_email: profile.email,
    invited_at: isoDaysAgo(28),
    joined_at: isoDaysAgo(28),
    created_at: isoDaysAgo(28),
    updated_at: ts,
  };

  const subscription: Subscription = {
    id: SEED_IDS.demoSubId,
    organization_id: orgId,
    plan_id: SEED_IDS.planFree,
    status: 'active',
    billing_interval: 'month',
    payment_provider: 'manual',
    external_subscription_id: 'demo-free-001',
    external_customer_ref: null,
    offer_id: null,
    current_period_start: isoDaysAgo(28),
    current_period_end: null,
    cancel_at_period_end: false,
    canceled_at: null,
    referred_by_affiliate_id: null,
    created_at: isoDaysAgo(28),
    updated_at: ts,
  };

  const stylePreset = buildDefaultStylePreset(orgId, SEED_IDS.demoStylePresetId);
  const { pipeline, stages } = buildDefaultPipelineAndStages(orgId, SEED_IDS.demoPipelineId, 'es');
  const stageByKey = Object.fromEntries(stages.map((s) => [s.key, s.id])) as Record<ContactStatus, string>;

  const virtualCard: VirtualCard = {
    id: SEED_IDS.demoCardId,
    organization_id: orgId,
    slug: 'elena-morales',
    status: 'published',
    title: 'Elena Morales',
    subtitle: 'Consultora de Ventas B2B',
    bio: 'Ayudo a coaches y consultores a construir un sistema predecible para captar y cerrar clientes.',
    avatar_path: null,
    cover_path: null,
    theme_settings: {
      schema_version: 1,
      background: '#FFFFFF',
      text: '#0D0D0D',
      button_bg: '#181818',
      button_text: '#FFFFFF',
      button_radius: 8,
    },
    seo_title: 'Elena Morales — Consultora de Ventas B2B',
    seo_description: 'Agenda una sesión de diagnóstico o accede al entrenamiento gratuito.',
    og_image_path: null,
    show_badge: true,
    custom_domain_id: null,
    locale: 'es',
    published_at: isoDaysAgo(20),
    created_at: isoDaysAgo(26),
    updated_at: ts,
  };

  const cardLinks: CardLink[] = [
    {
      id: '51000000-0000-4000-8000-000000000001',
      organization_id: orgId,
      card_id: virtualCard.id,
      block_type: 'funnel',
      label: 'Entrenamiento gratuito: Sistema de Cierre',
      url: null,
      funnel_id: SEED_IDS.demoFunnelId,
      config: {},
      position: 0,
      is_visible: true,
      created_at: isoDaysAgo(26),
      updated_at: ts,
    },
    {
      id: '51000000-0000-4000-8000-000000000002',
      organization_id: orgId,
      card_id: virtualCard.id,
      block_type: 'whatsapp',
      label: 'Escríbeme por WhatsApp',
      url: 'https://wa.me/51999999999',
      funnel_id: null,
      config: { message: 'Hola Elena, quiero conocer tu programa.' },
      position: 1,
      is_visible: true,
      created_at: isoDaysAgo(26),
      updated_at: ts,
    },
    {
      id: '51000000-0000-4000-8000-000000000003',
      organization_id: orgId,
      card_id: virtualCard.id,
      block_type: 'web',
      label: 'Casos de estudio',
      url: 'https://example.com/casos',
      funnel_id: null,
      config: {},
      position: 2,
      is_visible: true,
      created_at: isoDaysAgo(26),
      updated_at: ts,
    },
  ];

  const funnel: Funnel = {
    id: SEED_IDS.demoFunnelId,
    organization_id: orgId,
    name: 'Sistema de Diagnóstico B2B',
    slug: 'diagnostico-b2b',
    status: 'published',
    description: 'Embudo principal de captación y agendamiento de llamadas de diagnóstico.',
    locale: 'es',
    custom_domain_id: null,
    source_resource_id: null,
    cloned_from_funnel_id: null,
    published_at: isoDaysAgo(18),
    created_at: isoDaysAgo(25),
    updated_at: ts,
  };

  const pageDefs: Array<{ slug: string; name: string; page_type: FunnelPageType; headline: string }> = [
    { slug: 'captura', name: 'Captura', page_type: 'landing', headline: 'Escala tus ventas consultivas con un sistema predecible' },
    { slug: 'vsl', name: 'Clase VSL', page_type: 'vsl', headline: 'Cómo cerrar clientes de alto valor cada semana' },
    { slug: 'calificacion', name: 'Calificación', page_type: 'qualification', headline: 'Aplica a tu sesión estratégica' },
    { slug: 'agendamiento', name: 'Agenda', page_type: 'scheduling', headline: 'Elige tu horario disponible' },
    { slug: 'gracias', name: 'Gracias', page_type: 'thank_you', headline: 'Tu sesión está confirmada' },
  ];

  const funnelPages: FunnelPage[] = pageDefs.map((p, idx) => ({
    id: `61000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    funnel_id: funnel.id,
    name: p.name,
    page_type: p.page_type,
    position: idx,
    slug: p.slug,
    status: idx < 4 ? 'published' : 'draft',
    locale: 'es',
    settings: {
      seo: { title: `${p.name} — ${funnel.name}`, description: '', share_image: null },
      canvas: { mode: 'boxed', max_width: 1100, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
      background: { color: '#FFFFFF', image: null },
      colors: { text: '#0D0D0D', primary: '#181818' },
      typography: {
        body: { font: 'Inter', size: 16 },
        h1: { font: 'Inter', size: 40 },
        h2: { font: 'Inter', size: 30 },
        h3: { font: 'Inter', size: 22 },
        h4: { font: 'Inter', size: 18 },
      },
      borders: { radius: 8 },
      tracking: {},
    },
    draft_content: {
      schema_version: 1,
      sections: [
        {
          id: `sec_${idx + 1}_1`,
          type: 'section',
          props: { columns: 1, padding: { top: 48, right: 24, bottom: 48, left: 24 } },
          responsive: {},
          columns: [
            {
              id: `col_${idx + 1}_1`,
              type: 'column',
              props: { width: 100 },
              children: [
                {
                  id: `el_${idx + 1}_1`,
                  type: 'heading',
                  props: { text: p.headline, level: 1, align: 'center' },
                  responsive: { mobile: { font_size: 28 } },
                },
                {
                  id: `el_${idx + 1}_2`,
                  type: 'paragraph',
                  props: { text: 'Estructura base lista para editarse en el constructor visual (B2).', align: 'center' },
                  responsive: {},
                },
                {
                  id: `el_${idx + 1}_3`,
                  type: 'button',
                  props: { text: idx < 4 ? 'Continuar' : 'Volver al inicio', action: { type: 'next_page' } },
                  responsive: {},
                },
              ],
            },
          ],
        },
      ],
    },
    schema_version: 1,
    published_snapshot_id: null,
    created_at: isoDaysAgo(25),
    updated_at: ts,
  }));

  const form: Form = {
    id: SEED_IDS.demoFormId,
    organization_id: orgId,
    name: 'Calificación Diagnóstico B2B',
    form_type: 'multi_step',
    status: 'published',
    locale: 'es',
    definition: {
      schema_version: 1,
      steps: [
        {
          id: 'step_1',
          fields: [
            { id: 'f_name', type: 'text', label: 'Nombre', required: true },
            { id: 'f_email', type: 'email', label: 'Correo electrónico', required: true },
          ],
        },
        {
          id: 'step_2',
          fields: [
            { id: 'f_revenue', type: 'select', label: 'Facturación mensual actual', required: true },
          ],
        },
      ],
    },
    scoring_rules: {
      rules: [
        { field_id: 'f_revenue', operator: 'equals', value: '5k_15k', points: 60 },
        { field_id: 'f_revenue', operator: 'equals', value: 'over_15k', points: 90 },
      ],
    },
    qualification_threshold: 60,
    on_submit: {
      qualified_action: { type: 'next_page' },
      unqualified_action: {
        type: 'message',
        message: 'Gracias por postular. Revisaremos tu información y nos pondremos en contacto contigo.',
        redirect_url: '',
      },
    },
    schema_version: 1,
    created_at: isoDaysAgo(24),
    updated_at: ts,
  };

  const appointmentType: AppointmentType = {
    id: SEED_IDS.demoAppointmentTypeId,
    organization_id: orgId,
    name: 'Sesión de diagnóstico 30 min',
    slug: 'diagnostico-30m',
    duration_minutes: 30,
    buffer_before_minutes: 10,
    buffer_after_minutes: 10,
    min_notice_minutes: 120,
    max_days_ahead: 30,
    location_type: 'video',
    meeting_provider: 'none',
    pre_form_id: form.id,
    locale: 'es',
    is_active: true,
    created_at: isoDaysAgo(24),
    updated_at: ts,
  };

  const availabilityRules: AvailabilityRule[] = [1, 2, 3, 4, 5].map((weekday, idx) => ({
    id: `81000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    user_id: userId,
    appointment_type_id: appointmentType.id,
    weekday,
    start_time: '09:00',
    end_time: '17:00',
    timezone: 'America/Lima',
    is_active: true,
    created_at: isoDaysAgo(24),
    updated_at: ts,
  }));

  const samplePeople: Array<{
    first_name: string;
    last_name: string;
    email: string;
    company: string;
    country: string;
    status: ContactStatus;
    source: string;
    score: number;
    daysAgo: number;
  }> = [
    { first_name: 'Carlos', last_name: 'Mendoza', email: 'carlos.mendoza@demo.co', company: 'Impulso Digital', country: 'MX', status: 'won', source: 'instagram', score: 90, daysAgo: 21 },
    { first_name: 'Lucía', last_name: 'Vargas', email: 'lucia.vargas@demo.co', company: 'Vargas Consulting', country: 'CO', status: 'won', source: 'linkedin', score: 85, daysAgo: 18 },
    { first_name: 'Diego', last_name: 'Paredes', email: 'diego.paredes@demo.co', company: 'Paredes Studio', country: 'PE', status: 'won', source: 'meta_ads', score: 75, daysAgo: 15 },
    { first_name: 'Sofía', last_name: 'Rojas', email: 'sofia.rojas@demo.co', company: 'Rojas Coaching', country: 'CL', status: 'appointment_scheduled', source: 'instagram', score: 80, daysAgo: 10 },
    { first_name: 'Mateo', last_name: 'Salazar', email: 'mateo.salazar@demo.co', company: 'Salazar Labs', country: 'MX', status: 'appointment_scheduled', source: 'youtube', score: 70, daysAgo: 8 },
    { first_name: 'Valentina', last_name: 'Cruz', email: 'valentina.cruz@demo.co', company: 'Cruz Advisory', country: 'AR', status: 'qualified', source: 'linkedin', score: 65, daysAgo: 7 },
    { first_name: 'Andrés', last_name: 'Navarro', email: 'andres.navarro@demo.co', company: 'Navarro Ops', country: 'ES', status: 'contacted', source: 'meta_ads', score: 60, daysAgo: 6 },
    { first_name: 'Camila', last_name: 'Ortega', email: 'camila.ortega@demo.co', company: 'Ortega Media', country: 'PE', status: 'new', source: 'instagram', score: 40, daysAgo: 4 },
    { first_name: 'Javier', last_name: 'Soto', email: 'javier.soto@demo.co', company: 'Soto Capital', country: 'CO', status: 'no_show', source: 'youtube', score: 70, daysAgo: 9 },
    { first_name: 'Mariana', last_name: 'Silva', email: 'mariana.silva@demo.co', company: 'Silva Brand', country: 'UY', status: 'qualified', source: 'instagram', score: 80, daysAgo: 3 },
    { first_name: 'Tomás', last_name: 'Herrera', email: 'tomas.herrera@demo.co', company: 'Herrera Tech', country: 'MX', status: 'lost', source: 'meta_ads', score: 50, daysAgo: 12 },
    { first_name: 'Paula', last_name: 'Reyes', email: 'paula.reyes@demo.co', company: 'Reyes Academy', country: 'CL', status: 'new', source: 'linkedin', score: 55, daysAgo: 1 },
  ];

  const contacts: Contact[] = samplePeople.map((p, idx) => ({
    id: `90000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    first_name: p.first_name,
    last_name: p.last_name,
    email: p.email,
    phone: null,
    company: p.company,
    country: p.country,
    locale: 'es',
    status: p.status,
    pipeline_id: pipeline.id,
    stage_id: stageByKey[p.status],
    source: p.source,
    score: p.score,
    assigned_to: userId,
    visitor_id: `91000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    custom_fields: {},
    marketing_consent: true,
    consent_at: isoDaysAgo(p.daysAgo),
    last_activity_at: isoDaysAgo(Math.max(0, p.daysAgo - 1)),
    is_locked_by_plan: false,
    archived_at: null,
    created_at: isoDaysAgo(p.daysAgo),
    updated_at: isoDaysAgo(Math.max(0, p.daysAgo - 1)),
  }));

  const visitors: Visitor[] = contacts.map((c, idx) => ({
    id: c.visitor_id as string,
    organization_id: orgId,
    first_seen_at: isoDaysAgo(samplePeople[idx].daysAgo + 1),
    last_seen_at: c.last_activity_at ?? ts,
    contact_id: c.id,
    device_type: idx % 2 === 0 ? 'mobile' : 'desktop',
    country_approx: c.country,
    consent_status: 'granted',
    created_at: isoDaysAgo(samplePeople[idx].daysAgo + 1),
    updated_at: ts,
  }));

  const sessions: TrackingSession[] = visitors.map((v, idx) => ({
    id: `92000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    visitor_id: v.id,
    started_at: v.first_seen_at,
    ended_at: null,
    referrer: `https://${samplePeople[idx].source}.com`,
    landing_url: `/card/${virtualCard.slug}`,
    utm_source: samplePeople[idx].source,
    utm_medium: 'social',
    utm_campaign: 'diagnostico_q4',
    utm_term: null,
    utm_content: null,
    device_type: v.device_type,
    browser: 'Chrome',
    created_at: v.first_seen_at,
    updated_at: ts,
  }));

  const attributions: Attribution[] = contacts.map((c, idx) => ({
    id: `93000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    contact_id: c.id,
    touch_type: 'first',
    visitor_id: c.visitor_id,
    session_id: sessions[idx].id,
    source: samplePeople[idx].source,
    medium: 'social',
    campaign: 'diagnostico_q4',
    term: null,
    content: null,
    referrer: sessions[idx].referrer,
    landing_page: `/card/${virtualCard.slug}`,
    touched_at: sessions[idx].started_at,
    created_at: sessions[idx].started_at,
    updated_at: ts,
  }));

  const appointments: Appointment[] = [
    { contactIdx: 0, starts: isoDaysAgo(19, 15), status: 'completed' as const },
    { contactIdx: 1, starts: isoDaysAgo(16, 16), status: 'completed' as const },
    { contactIdx: 2, starts: isoDaysAgo(13, 14), status: 'completed' as const },
    { contactIdx: 8, starts: isoDaysAgo(5, 17), status: 'no_show' as const },
    { contactIdx: 3, starts: isoDaysAhead(1, 15), status: 'scheduled' as const },
    { contactIdx: 4, starts: isoDaysAhead(2, 16), status: 'scheduled' as const },
  ].map((a, idx) => {
    const ends = new Date(new Date(a.starts).getTime() + 30 * 60000).toISOString();
    return {
      id: `94000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
      organization_id: orgId,
      appointment_type_id: appointmentType.id,
      contact_id: contacts[a.contactIdx].id,
      host_user_id: userId,
      starts_at: a.starts,
      ends_at: ends,
      invitee_timezone: 'America/Lima',
      status: a.status,
      cancel_reason: null,
      meeting_url: null,
      external_event_id: null,
      funnel_id: funnel.id,
      page_id: funnelPages[3].id,
      visitor_id: contacts[a.contactIdx].visitor_id,
      session_id: sessions[a.contactIdx].id,
      form_submission_id: null,
      idempotency_key: `seed_appt_${idx + 1}`,
      created_at: isoDaysAgo(Math.max(1, 20 - idx * 2)),
      updated_at: ts,
    };
  });

  const opportunities: Opportunity[] = [
    { contactIdx: 0, name: 'Mentoría Ejecutiva 6m', amount: 300000, status: 'won' as const, daysAgo: 18 },
    { contactIdx: 1, name: 'Programa Sistema Ventas', amount: 240000, status: 'won' as const, daysAgo: 15 },
    { contactIdx: 2, name: 'Consultoría Intensiva', amount: 180000, status: 'won' as const, daysAgo: 12 },
    { contactIdx: 3, name: 'Mentoría Ejecutiva 6m', amount: 300000, status: 'open' as const, daysAgo: 4 },
  ].map((o, idx) => ({
    id: `95000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    contact_id: contacts[o.contactIdx].id,
    name: o.name,
    pipeline_id: pipeline.id,
    stage_id: o.status === 'won' ? stageByKey.won : stageByKey.appointment_scheduled,
    product_name: o.name,
    expected_amount_cents: o.amount,
    currency: 'USD',
    status: o.status,
    lost_reason: null,
    closed_at: o.status === 'won' ? isoDaysAgo(o.daysAgo - 2) : null,
    assigned_to: userId,
    appointment_id: appointments[idx]?.id ?? null,
    custom_fields: {},
    created_at: isoDaysAgo(o.daysAgo),
    updated_at: ts,
  }));

  const sales: Sale[] = [
    { oppIdx: 0, status: 'paid' as const, daysAgo: 16 },
    { oppIdx: 1, status: 'partial' as const, daysAgo: 13 },
    { oppIdx: 2, status: 'paid' as const, daysAgo: 10 },
  ].map((s, idx) => ({
    id: `96000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    contact_id: opportunities[s.oppIdx].contact_id,
    opportunity_id: opportunities[s.oppIdx].id,
    product_name: opportunities[s.oppIdx].name,
    total_amount_cents: opportunities[s.oppIdx].expected_amount_cents,
    currency: 'USD',
    status: s.status,
    sold_at: isoDaysAgo(s.daysAgo),
    created_at: isoDaysAgo(s.daysAgo),
    updated_at: ts,
  }));

  const salePayments: SalePayment[] = [
    {
      id: '97000000-0000-4000-8000-000000000001',
      organization_id: orgId,
      sale_id: sales[0].id,
      installment_number: 1,
      amount_cents: 300000,
      currency: 'USD',
      method: 'transferencia',
      due_date: isoDaysAgo(16).slice(0, 10),
      paid_at: isoDaysAgo(16),
      status: 'paid',
      external_provider: null,
      external_payment_id: null,
      notes: 'Pago único',
      created_at: isoDaysAgo(16),
      updated_at: ts,
    },
    {
      id: '97000000-0000-4000-8000-000000000002',
      organization_id: orgId,
      sale_id: sales[1].id,
      installment_number: 1,
      amount_cents: 120000,
      currency: 'USD',
      method: 'tarjeta',
      due_date: isoDaysAgo(13).slice(0, 10),
      paid_at: isoDaysAgo(13),
      status: 'paid',
      external_provider: null,
      external_payment_id: null,
      notes: 'Cuota 1 de 2',
      created_at: isoDaysAgo(13),
      updated_at: ts,
    },
    {
      id: '97000000-0000-4000-8000-000000000003',
      organization_id: orgId,
      sale_id: sales[1].id,
      installment_number: 2,
      amount_cents: 120000,
      currency: 'USD',
      method: 'tarjeta',
      due_date: isoDaysAhead(17).slice(0, 10),
      paid_at: null,
      status: 'scheduled',
      external_provider: null,
      external_payment_id: null,
      notes: 'Cuota 2 de 2',
      created_at: isoDaysAgo(13),
      updated_at: ts,
    },
    {
      id: '97000000-0000-4000-8000-000000000004',
      organization_id: orgId,
      sale_id: sales[2].id,
      installment_number: 1,
      amount_cents: 180000,
      currency: 'USD',
      method: 'transferencia',
      due_date: isoDaysAgo(10).slice(0, 10),
      paid_at: isoDaysAgo(10),
      status: 'paid',
      external_provider: null,
      external_payment_id: null,
      notes: 'Pago completo',
      created_at: isoDaysAgo(10),
      updated_at: ts,
    },
  ];

  const contactEvents: ContactEvent[] = contacts.slice(0, 6).map((c, idx) => ({
    id: `98000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`,
    organization_id: orgId,
    contact_id: c.id,
    event_type: idx < 3 ? 'sale_won' : 'contact_created',
    occurred_at: c.created_at,
    payload: { source: c.source },
    tracking_event_id: null,
    created_at: c.created_at,
    updated_at: ts,
  }));

  const trackingEvents: TrackingEvent[] = contacts.flatMap((c, idx) => {
    const baseTime = sessions[idx].started_at;
    return [
      {
        id: `99000000-0000-4000-8000-${String(idx * 2 + 1).padStart(12, '0')}`,
        organization_id: orgId,
        event_name: 'card_viewed',
        visitor_id: c.visitor_id,
        session_id: sessions[idx].id,
        contact_id: c.id,
        occurred_at: baseTime,
        url: `/card/${virtualCard.slug}`,
        referrer: sessions[idx].referrer,
        card_id: virtualCard.id,
        funnel_id: null,
        page_id: null,
        element_id: null,
        properties: { utm_source: samplePeople[idx].source },
        source: 'client',
        idempotency_key: `seed_evt_card_${idx + 1}`,
        created_at: baseTime,
        updated_at: baseTime,
      },
      {
        id: `99000000-0000-4000-8000-${String(idx * 2 + 2).padStart(12, '0')}`,
        organization_id: orgId,
        event_name: 'page_viewed',
        visitor_id: c.visitor_id,
        session_id: sessions[idx].id,
        contact_id: c.id,
        occurred_at: c.created_at,
        url: `/f/${funnel.slug}/captura`,
        referrer: `/card/${virtualCard.slug}`,
        card_id: null,
        funnel_id: funnel.id,
        page_id: funnelPages[0].id,
        element_id: null,
        properties: {},
        source: 'client',
        idempotency_key: `seed_evt_page_${idx + 1}`,
        created_at: c.created_at,
        updated_at: c.created_at,
      },
    ];
  });

  await localAuthPut(authAccount);
  await Promise.all([
    dbPutMany('profiles', [profile]),
    dbPutMany('organizations', [org]),
    dbPutMany('organization_members', [member]),
    dbPutMany('subscriptions', [subscription]),
    dbPutMany('style_presets', [stylePreset]),
    dbPutMany('pipelines', [pipeline]),
    dbPutMany('pipeline_stages', stages),
    dbPutMany('virtual_cards', [virtualCard]),
    dbPutMany('card_links', cardLinks),
    dbPutMany('funnels', [funnel]),
    dbPutMany('funnel_pages', funnelPages),
    dbPutMany('forms', [form]),
    dbPutMany('appointment_types', [appointmentType]),
    dbPutMany('availability_rules', availabilityRules),
    dbPutMany('contacts', contacts),
    dbPutMany('visitors', visitors),
    dbPutMany('sessions', sessions),
    dbPutMany('attribution', attributions),
    dbPutMany('appointments', appointments),
    dbPutMany('opportunities', opportunities),
    dbPutMany('sales', sales),
    dbPutMany('sale_payments', salePayments),
    dbPutMany('contact_events', contactEvents),
    dbPutMany('tracking_events', trackingEvents),
  ]);
}

export async function ensureDatabaseSeeded(): Promise<void> {
  const existingPlans = await dbCount('plans');
  if (existingPlans === 0) {
    await seedGlobalData();
  }

  const currentVersion = localPrefsStore.getSeedVersion();
  const existingOrgs = await dbCount('organizations');
  if (!currentVersion && existingOrgs === 0) {
    await seedDemoAccountData();
    localPrefsStore.setSeedVersion(SEED_VERSION);
  } else if (!currentVersion) {
    localPrefsStore.setSeedVersion(SEED_VERSION);
  }

  await ensureSystemLibrarySeeded();
}
