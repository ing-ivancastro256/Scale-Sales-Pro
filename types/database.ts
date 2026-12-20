/**
 * Modelo de Base de Datos de Scale Sales Pro — Anexo A v1.4
 * Todos los nombres de tablas y campos siguen exactamente snake_case del Anexo A.
 * Importes: enteros en centavos + currency (ISO 4217).
 * Fechas: ISO 8601 UTC (timestamptz).
 */

export type UUID = string;
export type ISOTimestamp = string;
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue | undefined }
  | JsonValue[];
export type JsonObject = { [key: string]: JsonValue | undefined };

export interface StandardTimestamps {
  created_at: ISOTimestamp;
  updated_at: ISOTimestamp;
}

export interface TenantEntity extends StandardTimestamps {
  id: UUID;
  organization_id: UUID;
}

/* ============================================================================
 * 3. Identidad y tenant
 * ==========================================================================*/

export interface Profile extends StandardTimestamps {
  id: UUID;
  email: string;
  full_name: string;
  avatar_path: string | null;
  timezone: string;
}

export interface Organization extends StandardTimestamps {
  id: UUID;
  name: string;
  slug: string;
  status: 'active' | 'suspended';
  locale: 'es' | 'en';
  default_timezone: string;
  default_currency: string;
  plan_id: UUID;
  referred_by_affiliate_id: UUID | null;
  referral_code_used: string | null;
  brand_name: string | null; // Reservado (white label)
  brand_logo_path: string | null; // Reservado (white label)
  brand_primary_color: string | null; // Reservado (white label)
}

export interface OrganizationMember extends TenantEntity {
  user_id: UUID;
  role: 'owner' | 'member';
  status: 'active' | 'invited' | 'removed';
  invited_email: string | null;
  invited_at: ISOTimestamp | null;
  joined_at: ISOTimestamp | null;
}

export interface PlatformAdmin {
  user_id: UUID;
  created_at: ISOTimestamp;
}

export interface SupportedLocale {
  code: 'es' | 'en';
  name: string;
  native_name: string;
  is_enabled: boolean;
  is_default: boolean;
  text_direction: 'ltr' | 'rtl';
}

/* ============================================================================
 * 4. Planes y billing
 * ==========================================================================*/

export type PlanCode = 'free' | 'starter' | 'pro';
export type PaymentProvider = 'hotmart' | 'stripe' | 'paypal' | 'manual';

export interface Plan extends StandardTimestamps {
  id: UUID;
  code: PlanCode;
  name: string;
  sort_order: number;
  is_public: boolean;
  is_active: boolean;
}

export interface PlanPrice extends StandardTimestamps {
  id: UUID;
  plan_id: UUID;
  billing_interval: 'month' | 'year';
  amount_cents: number;
  currency: string;
  payment_provider: Exclude<PaymentProvider, 'manual'>;
  external_offer_id: string | null;
  is_active: boolean;
}

export interface PlanOffer extends StandardTimestamps {
  id: UUID;
  plan_id: UUID;
  code: string;
  offer_amount_cents: number;
  duration_months: number;
  then_price_id: UUID;
  own_sales_only: boolean;
  is_active: boolean;
}

export type EntitlementKey =
  | 'max_funnels'
  | 'max_contacts'
  | 'max_pages'
  | 'max_forms'
  | 'max_custom_domains'
  | 'max_users'
  | 'can_remove_card_badge'
  | 'advanced_forms'
  | 'crm_kanban'
  | 'crm_notes_activities_tags'
  | 'crm_opportunities_sales'
  | 'crm_payments'
  | 'crm_customer_journey'
  | 'crm_multiple_pipelines'
  | 'crm_custom_fields'
  | 'crm_assignment'
  | 'crm_saved_views'
  | 'crm_reports'
  | 'ai_credits_monthly';

export interface PlanEntitlement extends StandardTimestamps {
  id: UUID;
  plan_id: UUID;
  key: EntitlementKey;
  value_int: number | null;
  value_bool: boolean | null;
  value_text: string | null;
  is_unlimited: boolean;
}

export interface Subscription extends TenantEntity {
  plan_id: UUID;
  status: 'pending' | 'active' | 'past_due' | 'canceled' | 'expired';
  billing_interval: 'month' | 'year';
  payment_provider: PaymentProvider;
  external_subscription_id: string | null;
  external_customer_ref: string | null;
  offer_id: UUID | null;
  current_period_start: ISOTimestamp;
  current_period_end: ISOTimestamp | null;
  cancel_at_period_end: boolean;
  canceled_at: ISOTimestamp | null;
  referred_by_affiliate_id: UUID | null;
}

export interface Payment extends TenantEntity {
  subscription_id: UUID;
  amount_cents: number;
  currency: string;
  status: 'paid' | 'failed' | 'refunded' | 'chargeback';
  payment_provider: PaymentProvider;
  external_payment_id: string;
  paid_at: ISOTimestamp | null;
}

export interface WebhookEvent {
  id: UUID;
  provider: string;
  external_event_id: string;
  event_type: string;
  payload: JsonObject;
  status: 'received' | 'processed' | 'failed';
  received_at: ISOTimestamp;
  processed_at: ISOTimestamp | null;
}

export interface UsageCounter extends TenantEntity {
  counter_key: string;
  value_int: number;
}

/* ============================================================================
 * 5. Afiliados (solo tablas, sin interfaz) — Reservado
 * ==========================================================================*/

export interface Affiliate extends StandardTimestamps {
  id: UUID;
  user_id: UUID;
  code: string;
  status: 'pending' | 'active' | 'suspended';
  source: 'hotmart' | 'own';
  external_affiliate_ref: string | null;
  payout_method: string | null;
  payout_details: JsonObject | null;
}

export interface AffiliateLink extends StandardTimestamps {
  id: UUID;
  affiliate_id: UUID;
  code: string;
  target_url: string;
  campaign: string | null;
  is_active: boolean;
}

export interface CommissionRule extends StandardTimestamps {
  id: UUID;
  scope: 'global' | 'plan' | 'affiliate';
  plan_id: UUID | null;
  affiliate_id: UUID | null;
  commission_type: 'recurring' | 'one_time';
  rate_percent: number;
  duration_months: number | null;
  is_active: boolean;
}

export interface Referral extends StandardTimestamps {
  id: UUID;
  affiliate_id: UUID;
  referral_link_id: UUID | null;
  referred_organization_id: UUID;
  source: 'link' | 'code' | 'hotmart';
  visitor_id: UUID | null;
  status: 'pending' | 'converted' | 'void';
  attributed_at: ISOTimestamp;
}

export interface ReferralEvent extends StandardTimestamps {
  id: UUID;
  affiliate_id: UUID;
  referral_id: UUID | null;
  event_type: 'click' | 'signup' | 'subscription_started' | 'payment' | 'refund';
  visitor_id: UUID | null;
  occurred_at: ISOTimestamp;
  metadata: JsonObject;
  idempotency_key: string;
}

export interface Commission extends StandardTimestamps {
  id: UUID;
  affiliate_id: UUID;
  referral_id: UUID;
  subscription_id: UUID;
  payment_id: UUID;
  rule_id: UUID | null;
  base_amount_cents: number;
  rate_percent: number;
  amount_cents: number;
  currency: string;
  commission_type: 'recurring' | 'one_time';
  status: 'pending' | 'approved' | 'paid' | 'void';
  available_at: ISOTimestamp | null;
}

export interface AffiliatePayout extends StandardTimestamps {
  id: UUID;
  affiliate_id: UUID;
  amount_cents: number;
  currency: string;
  method: string;
  status: 'pending' | 'processing' | 'paid' | 'failed';
  period_start: string;
  period_end: string;
  paid_at: ISOTimestamp | null;
  external_reference: string | null;
}

export interface PayoutItem extends StandardTimestamps {
  id: UUID;
  payout_id: UUID;
  commission_id: UUID;
}

/* ============================================================================
 * 6. Tarjeta virtual
 * ==========================================================================*/

export interface VirtualCard extends TenantEntity {
  slug: string;
  status: 'draft' | 'published';
  title: string;
  subtitle: string;
  bio: string;
  avatar_path: string | null;
  cover_path: string | null;
  theme_settings: JsonObject;
  seo_title: string | null;
  seo_description: string | null;
  og_image_path: string | null;
  show_badge: boolean;
  custom_domain_id: UUID | null;
  locale: 'es' | 'en';
  published_at: ISOTimestamp | null;
}

export type CardBlockType =
  | 'link'
  | 'social'
  | 'whatsapp'
  | 'email'
  | 'phone'
  | 'web'
  | 'funnel'
  | 'video'
  | 'separator'
  | 'promo_text'
  | 'cta';

export interface CardLink extends TenantEntity {
  card_id: UUID;
  block_type: CardBlockType;
  label: string;
  url: string | null;
  funnel_id: UUID | null;
  config: JsonObject;
  position: number;
  is_visible: boolean;
}

/* ============================================================================
 * 7. Embudos y editor
 * ==========================================================================*/

export interface Funnel extends TenantEntity {
  name: string;
  slug: string;
  status: 'draft' | 'published' | 'archived';
  description: string | null;
  locale: 'es' | 'en';
  custom_domain_id: UUID | null;
  source_resource_id: UUID | null;
  cloned_from_funnel_id: UUID | null;
  published_at: ISOTimestamp | null;
}

export interface FunnelShare extends TenantEntity {
  funnel_id: UUID;
  token: string;
  is_active: boolean;
  expires_at: ISOTimestamp | null;
  import_count: number;
}

export type FunnelPageType =
  | 'landing'
  | 'vsl'
  | 'qualification'
  | 'scheduling'
  | 'thank_you'
  | 'custom';

export interface FunnelPage extends TenantEntity {
  funnel_id: UUID;
  name: string;
  page_type: FunnelPageType;
  position: number;
  slug: string;
  status: 'draft' | 'published';
  locale: 'es' | 'en';
  settings: JsonObject;
  draft_content: JsonObject;
  schema_version: number;
  published_snapshot_id: UUID | null;
}

export interface PageVersion extends TenantEntity {
  page_id: UUID;
  version_number: number;
  content: JsonObject;
  schema_version: number;
  source: 'autosave' | 'manual' | 'restore' | 'publish';
  label: string | null;
  created_by: UUID;
}

export interface PublishedSnapshot extends TenantEntity {
  page_id: UUID;
  content: JsonObject;
  schema_version: number;
  published_by: UUID;
  published_at: ISOTimestamp;
}

export interface StylePreset extends TenantEntity {
  name: string;
  colors: JsonObject;
  fonts: JsonObject;
  type_scale: JsonObject;
}

/* ============================================================================
 * 8. Biblioteca
 * ==========================================================================*/

export type LibraryResourceType = 'template' | 'funnel_template' | 'block' | 'popup';

export interface LibraryResource extends StandardTimestamps {
  id: UUID;
  organization_id: UUID | null;
  resource_type: LibraryResourceType;
  name: string;
  description: string | null;
  category_id: UUID | null;
  locale: 'es' | 'en';
  translation_group_id: UUID | null;
  content: JsonObject;
  schema_version: number;
  popup_settings: JsonObject | null;
  thumbnail_path: string | null;
  is_system: boolean;
}

export interface LibraryCategory extends StandardTimestamps {
  id: UUID;
  organization_id: UUID | null;
  resource_type: LibraryResourceType;
  name: string;
  position: number;
}

export interface LibraryFavorite extends TenantEntity {
  user_id: UUID;
  resource_id: UUID;
}

export interface MediaAsset extends TenantEntity {
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  uploaded_by: UUID;
}

/* ============================================================================
 * 9. Formularios
 * ==========================================================================*/

export type FormType = 'basic' | 'inline' | 'two_step' | 'multi_step';

export interface Form extends TenantEntity {
  name: string;
  form_type: FormType;
  status: 'draft' | 'published';
  locale: 'es' | 'en';
  definition: JsonObject;
  scoring_rules: JsonObject;
  qualification_threshold: number;
  on_submit: JsonObject;
  schema_version: number;
}

export interface FormSubmission extends TenantEntity {
  form_id: UUID;
  contact_id: UUID | null;
  funnel_id: UUID | null;
  page_id: UUID | null;
  visitor_id: UUID | null;
  session_id: UUID | null;
  answers: JsonObject;
  score: number;
  is_qualified: boolean;
  attribution_snapshot: JsonObject;
  locale: 'es' | 'en';
  idempotency_key: string;
  submitted_at: ISOTimestamp;
}

/* ============================================================================
 * 10. CRM
 * ==========================================================================*/

export type ContactStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'appointment_scheduled'
  | 'no_show'
  | 'won'
  | 'lost';

export interface Contact extends TenantEntity {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  country: string | null;
  locale: 'es' | 'en';
  status: ContactStatus;
  pipeline_id: UUID | null;
  stage_id: UUID | null;
  source: string | null;
  score: number;
  assigned_to: UUID | null;
  visitor_id: UUID | null;
  custom_fields: JsonObject;
  marketing_consent: boolean;
  consent_at: ISOTimestamp | null;
  last_activity_at: ISOTimestamp | null;
  is_locked_by_plan: boolean;
  archived_at: ISOTimestamp | null;
}

export interface Pipeline extends TenantEntity {
  name: string;
  is_default: boolean;
}

export interface PipelineStage extends TenantEntity {
  pipeline_id: UUID;
  name: string;
  key: string;
  position: number;
  color: string;
  is_won: boolean;
  is_lost: boolean;
}

export interface ContactNote extends TenantEntity {
  contact_id: UUID;
  author_user_id: UUID;
  body: string;
}

export interface ContactEvent extends TenantEntity {
  contact_id: UUID;
  event_type: string;
  occurred_at: ISOTimestamp;
  payload: JsonObject;
  tracking_event_id: UUID | null;
}

export type ActivityType =
  | 'call'
  | 'message'
  | 'meeting'
  | 'note'
  | 'task'
  | 'follow_up'
  | 'proposal';

export interface Activity extends TenantEntity {
  contact_id: UUID;
  opportunity_id: UUID | null;
  activity_type: ActivityType;
  title: string;
  description: string | null;
  due_at: ISOTimestamp | null;
  completed_at: ISOTimestamp | null;
  assigned_to: UUID | null;
}

export interface Opportunity extends TenantEntity {
  contact_id: UUID;
  name: string;
  pipeline_id: UUID | null;
  stage_id: UUID | null;
  product_name: string | null;
  expected_amount_cents: number;
  currency: string;
  status: 'open' | 'won' | 'lost';
  lost_reason: string | null;
  closed_at: ISOTimestamp | null;
  assigned_to: UUID | null;
  appointment_id: UUID | null;
  custom_fields: JsonObject;
}

export interface Sale extends TenantEntity {
  contact_id: UUID;
  opportunity_id: UUID | null;
  product_name: string;
  total_amount_cents: number;
  currency: string;
  status: 'open' | 'partial' | 'paid' | 'canceled';
  sold_at: ISOTimestamp;
}

export interface SalePayment extends TenantEntity {
  sale_id: UUID;
  installment_number: number;
  amount_cents: number;
  currency: string;
  method: string;
  due_date: string | null;
  paid_at: ISOTimestamp | null;
  status: 'scheduled' | 'paid' | 'void';
  external_provider: string | null;
  external_payment_id: string | null;
  notes: string | null;
}

export interface Tag extends TenantEntity {
  name: string;
  color: string;
}

export interface ContactTag extends TenantEntity {
  contact_id: UUID;
  tag_id: UUID;
}

export interface CustomFieldDefinition extends TenantEntity {
  entity_type: 'contact' | 'opportunity';
  key: string;
  label: string;
  field_type: 'text' | 'number' | 'date' | 'select' | 'boolean';
  options: JsonObject | null;
  position: number;
  is_active: boolean;
}

export interface SavedView extends TenantEntity {
  user_id: UUID;
  entity_type: 'contact' | 'opportunity';
  name: string;
  filters: JsonObject;
  sort: JsonObject;
  is_shared: boolean;
}

/* ============================================================================
 * 11. Calendario
 * ==========================================================================*/

export interface AppointmentType extends TenantEntity {
  name: string;
  slug: string;
  duration_minutes: number;
  buffer_before_minutes: number;
  buffer_after_minutes: number;
  min_notice_minutes: number;
  max_days_ahead: number;
  location_type: 'video' | 'phone' | 'in_person' | 'custom';
  meeting_provider: 'none' | 'google_meet' | 'zoom';
  pre_form_id: UUID | null;
  locale: 'es' | 'en';
  is_active: boolean;
}

export interface AvailabilityRule extends TenantEntity {
  user_id: UUID;
  appointment_type_id: UUID | null;
  weekday: number; // 0-6
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  timezone: string;
  is_active: boolean;
}

export interface BlockedDate extends TenantEntity {
  user_id: UUID;
  starts_at: ISOTimestamp;
  ends_at: ISOTimestamp;
  reason: string | null;
}

export interface Appointment extends TenantEntity {
  appointment_type_id: UUID;
  contact_id: UUID;
  host_user_id: UUID;
  starts_at: ISOTimestamp;
  ends_at: ISOTimestamp;
  invitee_timezone: string;
  status: 'scheduled' | 'completed' | 'no_show' | 'canceled';
  cancel_reason: string | null;
  meeting_url: string | null;
  external_event_id: string | null;
  funnel_id: UUID | null;
  page_id: UUID | null;
  visitor_id: UUID | null;
  session_id: UUID | null;
  form_submission_id: UUID | null;
  idempotency_key: string;
}

/* ============================================================================
 * 12. Tracking y atribución
 * ==========================================================================*/

export interface Visitor extends TenantEntity {
  first_seen_at: ISOTimestamp;
  last_seen_at: ISOTimestamp;
  contact_id: UUID | null;
  device_type: string | null;
  country_approx: string | null;
  consent_status: 'unknown' | 'granted' | 'denied';
}

export interface TrackingSession extends TenantEntity {
  visitor_id: UUID;
  started_at: ISOTimestamp;
  ended_at: ISOTimestamp | null;
  referrer: string | null;
  landing_url: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  device_type: string | null;
  browser: string | null;
}

export interface TrackingEvent extends TenantEntity {
  event_name: string;
  visitor_id: UUID | null;
  session_id: UUID | null;
  contact_id: UUID | null;
  occurred_at: ISOTimestamp;
  url: string | null;
  referrer: string | null;
  card_id: UUID | null;
  funnel_id: UUID | null;
  page_id: UUID | null;
  element_id: string | null;
  properties: JsonObject;
  source: 'client' | 'server';
  idempotency_key: string;
}

export interface Attribution extends TenantEntity {
  contact_id: UUID;
  touch_type: 'first' | 'last';
  visitor_id: UUID | null;
  session_id: UUID | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  term: string | null;
  content: string | null;
  referrer: string | null;
  landing_page: string | null;
  touched_at: ISOTimestamp;
}

export interface ConsentRecord extends TenantEntity {
  visitor_id: UUID | null;
  contact_id: UUID | null;
  consent_type: 'analytics' | 'marketing';
  granted: boolean;
  policy_version: string;
  recorded_at: ISOTimestamp;
}

/* ============================================================================
 * 13. Integraciones, dominios y emails
 * ==========================================================================*/

export interface CustomDomain extends TenantEntity {
  domain: string;
  status: 'pending' | 'verified' | 'active' | 'failed';
  verification_token: string;
  target_type: 'card' | 'funnel';
  target_id: UUID;
  verified_at: ISOTimestamp | null;
}

export type IntegrationProvider =
  | 'getresponse'
  | 'activecampaign'
  | 'kit'
  | 'mailerlite'
  | 'brevo'
  | 'google_calendar'
  | 'zoom'
  | 'google_meet'
  | 'meta_pixel'
  | 'google_analytics'
  | 'zapier'
  | 'make'
  | 'n8n';

export interface Integration extends TenantEntity {
  provider: IntegrationProvider;
  status: 'disconnected' | 'connected' | 'error';
  config: JsonObject;
  connected_at: ISOTimestamp | null;
}

export interface IntegrationSecret extends TenantEntity {
  integration_id: UUID;
  encrypted_credentials: string;
}

export interface EmailTemplate extends StandardTimestamps {
  id: UUID;
  organization_id: UUID | null;
  template_key: string;
  locale: 'es' | 'en';
  translation_group_id: UUID | null;
  subject: string;
  body: string;
  is_system: boolean;
}

export interface EmailLog extends TenantEntity {
  template_key: string;
  to_email: string;
  contact_id: UUID | null;
  status: 'queued' | 'sent' | 'failed';
  provider_message_id: string | null;
  sent_at: ISOTimestamp | null;
}

export interface ApiKey extends TenantEntity {
  name: string;
  key_hash: string;
  last4: string;
  scopes: JsonValue[];
  last_used_at: ISOTimestamp | null;
  revoked_at: ISOTimestamp | null;
}

export interface OutboundWebhook extends TenantEntity {
  url: string;
  events: JsonValue[];
  secret_ref: string | null;
  is_active: boolean;
}

/* ============================================================================
 * 14. Administración y futuro
 * ==========================================================================*/

export interface AuditLog {
  id: UUID;
  organization_id: UUID | null;
  actor_user_id: UUID | null;
  action: string;
  entity_type: string;
  entity_id: UUID | null;
  before: JsonObject | null;
  after: JsonObject | null;
  ip_address: string | null;
  created_at: ISOTimestamp;
}

export interface AiCreditLedger extends TenantEntity {
  delta: number;
  reason: 'monthly_grant' | 'purchase' | 'usage';
  feature: string | null;
  reference_id: UUID | null;
}

/* ============================================================================
 * Mapa maestro de tablas (65 tablas del Anexo A v1.4)
 * ==========================================================================*/

export interface DatabaseSchema {
  profiles: Profile;
  organizations: Organization;
  organization_members: OrganizationMember;
  platform_admins: PlatformAdmin;
  supported_locales: SupportedLocale;

  plans: Plan;
  plan_prices: PlanPrice;
  plan_offers: PlanOffer;
  plan_entitlements: PlanEntitlement;
  subscriptions: Subscription;
  payments: Payment;
  webhook_events: WebhookEvent;
  usage_counters: UsageCounter;

  affiliates: Affiliate;
  affiliate_links: AffiliateLink;
  commission_rules: CommissionRule;
  referrals: Referral;
  referral_events: ReferralEvent;
  commissions: Commission;
  affiliate_payouts: AffiliatePayout;
  payout_items: PayoutItem;

  virtual_cards: VirtualCard;
  card_links: CardLink;

  funnels: Funnel;
  funnel_shares: FunnelShare;
  funnel_pages: FunnelPage;
  page_versions: PageVersion;
  published_snapshots: PublishedSnapshot;
  style_presets: StylePreset;

  library_resources: LibraryResource;
  library_categories: LibraryCategory;
  library_favorites: LibraryFavorite;
  media_assets: MediaAsset;

  forms: Form;
  form_submissions: FormSubmission;

  contacts: Contact;
  pipelines: Pipeline;
  pipeline_stages: PipelineStage;
  contact_notes: ContactNote;
  contact_events: ContactEvent;
  activities: Activity;
  opportunities: Opportunity;
  sales: Sale;
  sale_payments: SalePayment;
  tags: Tag;
  contact_tags: ContactTag;
  custom_field_definitions: CustomFieldDefinition;
  saved_views: SavedView;

  appointment_types: AppointmentType;
  availability_rules: AvailabilityRule;
  blocked_dates: BlockedDate;
  appointments: Appointment;

  visitors: Visitor;
  sessions: TrackingSession;
  tracking_events: TrackingEvent;
  attribution: Attribution;
  consent_records: ConsentRecord;

  custom_domains: CustomDomain;
  integrations: Integration;
  integration_secrets: IntegrationSecret;
  email_templates: EmailTemplate;
  email_log: EmailLog;
  api_keys: ApiKey;
  outbound_webhooks: OutboundWebhook;

  audit_log: AuditLog;
  ai_credit_ledger: AiCreditLedger;
}

export type TableName = keyof DatabaseSchema;

/* ============================================================================
 * Credenciales locales simuladas (solo para Fase A en store técnico separado)
 * ==========================================================================*/
export interface LocalAuthAccount {
  id: UUID; // Mismo id que profiles.id
  email: string;
  password_hash: string; // Hash simple local para simulación; NUNCA va a Supabase
  onboarding_completed: boolean;
  created_at: ISOTimestamp;
}
