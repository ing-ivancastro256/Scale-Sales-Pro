import type { TableName } from '@/types/database';

export const DB_NAME = 'scale_sales_pro_phase_a';
export const DB_VERSION = 1;

export type TableScope = 'global' | 'tenant' | 'server_only' | 'reserved';

export interface StoreIndexDef {
  name: string;
  keyPath: string | string[];
  unique?: boolean;
}

export interface StoreDefinition {
  name: TableName;
  keyPath: string;
  scope: TableScope;
  indexes?: StoreIndexDef[];
}

const ORG_INDEX: StoreIndexDef = { name: 'by_organization_id', keyPath: 'organization_id' };

export const STORE_DEFINITIONS: StoreDefinition[] = [
  // 3. Identidad y tenant
  { name: 'profiles', keyPath: 'id', scope: 'global', indexes: [{ name: 'by_email', keyPath: 'email', unique: true }] },
  { name: 'organizations', keyPath: 'id', scope: 'global', indexes: [{ name: 'by_slug', keyPath: 'slug', unique: true }] },
  {
    name: 'organization_members',
    keyPath: 'id',
    scope: 'tenant',
    indexes: [
      ORG_INDEX,
      { name: 'by_user_id', keyPath: 'user_id' },
      { name: 'by_org_user', keyPath: ['organization_id', 'user_id'], unique: true },
    ],
  },
  { name: 'platform_admins', keyPath: 'user_id', scope: 'server_only' },
  { name: 'supported_locales', keyPath: 'code', scope: 'global' },

  // 4. Planes y billing
  { name: 'plans', keyPath: 'id', scope: 'global', indexes: [{ name: 'by_code', keyPath: 'code', unique: true }] },
  { name: 'plan_prices', keyPath: 'id', scope: 'global', indexes: [{ name: 'by_plan_id', keyPath: 'plan_id' }] },
  { name: 'plan_offers', keyPath: 'id', scope: 'global', indexes: [{ name: 'by_plan_id', keyPath: 'plan_id' }] },
  {
    name: 'plan_entitlements',
    keyPath: 'id',
    scope: 'global',
    indexes: [
      { name: 'by_plan_id', keyPath: 'plan_id' },
      { name: 'by_plan_key', keyPath: ['plan_id', 'key'], unique: true },
    ],
  },
  { name: 'subscriptions', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'payments', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  {
    name: 'webhook_events',
    keyPath: 'id',
    scope: 'server_only',
    indexes: [{ name: 'by_provider_event', keyPath: ['provider', 'external_event_id'], unique: true }],
  },
  { name: 'usage_counters', keyPath: 'id', scope: 'reserved', indexes: [ORG_INDEX] },

  // 5. Afiliados (reservado)
  { name: 'affiliates', keyPath: 'id', scope: 'reserved', indexes: [{ name: 'by_code', keyPath: 'code', unique: true }] },
  { name: 'affiliate_links', keyPath: 'id', scope: 'reserved', indexes: [{ name: 'by_affiliate_id', keyPath: 'affiliate_id' }] },
  { name: 'commission_rules', keyPath: 'id', scope: 'reserved' },
  { name: 'referrals', keyPath: 'id', scope: 'reserved' },
  { name: 'referral_events', keyPath: 'id', scope: 'reserved', indexes: [{ name: 'by_idempotency_key', keyPath: 'idempotency_key', unique: true }] },
  { name: 'commissions', keyPath: 'id', scope: 'reserved' },
  { name: 'affiliate_payouts', keyPath: 'id', scope: 'reserved' },
  { name: 'payout_items', keyPath: 'id', scope: 'reserved', indexes: [{ name: 'by_commission_id', keyPath: 'commission_id', unique: true }] },

  // 6. Tarjeta virtual
  { name: 'virtual_cards', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_slug', keyPath: 'slug', unique: true }] },
  { name: 'card_links', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_card_id', keyPath: 'card_id' }] },

  // 7. Embudos y editor
  { name: 'funnels', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_org_slug', keyPath: ['organization_id', 'slug'] }] },
  { name: 'funnel_shares', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_token', keyPath: 'token', unique: true }] },
  {
    name: 'funnel_pages',
    keyPath: 'id',
    scope: 'tenant',
    indexes: [
      ORG_INDEX,
      { name: 'by_funnel_id', keyPath: 'funnel_id' },
      { name: 'by_funnel_slug', keyPath: ['funnel_id', 'slug'], unique: true },
    ],
  },
  { name: 'page_versions', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_page_id', keyPath: 'page_id' }] },
  { name: 'published_snapshots', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_page_id', keyPath: 'page_id' }] },
  { name: 'style_presets', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },

  // 8. Biblioteca
  { name: 'library_resources', keyPath: 'id', scope: 'global', indexes: [{ name: 'by_resource_type', keyPath: 'resource_type' }] },
  { name: 'library_categories', keyPath: 'id', scope: 'global' },
  {
    name: 'library_favorites',
    keyPath: 'id',
    scope: 'tenant',
    indexes: [ORG_INDEX, { name: 'by_user_resource', keyPath: ['user_id', 'resource_id'], unique: true }],
  },
  { name: 'media_assets', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },

  // 9. Formularios
  { name: 'forms', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  {
    name: 'form_submissions',
    keyPath: 'id',
    scope: 'tenant',
    indexes: [ORG_INDEX, { name: 'by_form_id', keyPath: 'form_id' }, { name: 'by_org_idemp', keyPath: ['organization_id', 'idempotency_key'], unique: true }],
  },

  // 10. CRM
  { name: 'contacts', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_status', keyPath: ['organization_id', 'status'] }, { name: 'by_created_at', keyPath: ['organization_id', 'created_at'] }] },
  { name: 'pipelines', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'pipeline_stages', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_pipeline_id', keyPath: 'pipeline_id' }] },
  { name: 'contact_notes', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_id', keyPath: 'contact_id' }] },
  { name: 'contact_events', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_id', keyPath: 'contact_id' }] },
  { name: 'activities', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_id', keyPath: 'contact_id' }] },
  { name: 'opportunities', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_id', keyPath: 'contact_id' }] },
  { name: 'sales', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_id', keyPath: 'contact_id' }] },
  { name: 'sale_payments', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_sale_id', keyPath: 'sale_id' }] },
  { name: 'tags', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'contact_tags', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_tag', keyPath: ['contact_id', 'tag_id'], unique: true }] },
  { name: 'custom_field_definitions', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'saved_views', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },

  // 11. Calendario
  { name: 'appointment_types', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'availability_rules', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'blocked_dates', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'appointments', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_host_starts', keyPath: ['host_user_id', 'starts_at'] }] },

  // 12. Tracking y atribución
  { name: 'visitors', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'sessions', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_visitor_id', keyPath: 'visitor_id' }] },
  {
    name: 'tracking_events',
    keyPath: 'id',
    scope: 'tenant',
    indexes: [
      ORG_INDEX,
      { name: 'by_org_occurred', keyPath: ['organization_id', 'occurred_at'] },
      { name: 'by_org_idemp', keyPath: ['organization_id', 'idempotency_key'], unique: true },
    ],
  },
  { name: 'attribution', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_contact_id', keyPath: 'contact_id' }] },
  { name: 'consent_records', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },

  // 13. Integraciones, dominios y emails
  { name: 'custom_domains', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX, { name: 'by_domain', keyPath: 'domain', unique: true }] },
  { name: 'integrations', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'integration_secrets', keyPath: 'id', scope: 'server_only', indexes: [ORG_INDEX] },
  { name: 'email_templates', keyPath: 'id', scope: 'global' },
  { name: 'email_log', keyPath: 'id', scope: 'tenant', indexes: [ORG_INDEX] },
  { name: 'api_keys', keyPath: 'id', scope: 'reserved', indexes: [ORG_INDEX] },
  { name: 'outbound_webhooks', keyPath: 'id', scope: 'reserved', indexes: [ORG_INDEX] },

  // 14. Administración y futuro
  { name: 'audit_log', keyPath: 'id', scope: 'server_only' },
  { name: 'ai_credit_ledger', keyPath: 'id', scope: 'reserved', indexes: [ORG_INDEX] },
];

export const ALL_TABLE_NAMES: TableName[] = STORE_DEFINITIONS.map((s) => s.name);

export const GLOBAL_SEED_TABLES: TableName[] = [
  'supported_locales',
  'plans',
  'plan_prices',
  'plan_offers',
  'plan_entitlements',
  'email_templates',
  'library_categories',
  'library_resources',
];

// Technical local-only stores used strictly for Phase A auth credentials and binary media blobs
export const TECHNICAL_LOCAL_AUTH_STORE = '_local_auth_accounts';
export const TECHNICAL_MEDIA_BLOB_STORE = '_local_media_blobs';
