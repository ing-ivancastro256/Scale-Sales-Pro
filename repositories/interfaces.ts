import type {
  AuditLog,
  CustomDomain,
  DatabaseSchema,
  EmailTemplate,
  FunnelShare,
  LibraryCategory,
  LibraryFavorite,
  LibraryResource,
  LibraryResourceType,
  Organization,
  OrganizationMember,
  PageVersion,
  Payment,
  Plan,
  PlanCode,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  PlatformAdmin,
  Profile,
  PublishedSnapshot,
  Subscription,
  SupportedLocale,
  TableName,
  TenantEntity,
  WebhookEvent,
} from '@/types/database';

export interface ProfilesRepository {
  getById(id: string): Promise<Profile | undefined>;
  getByEmail(email: string): Promise<Profile | undefined>;
  upsert(profile: Profile): Promise<Profile>;
}

export interface OrganizationsRepository {
  getById(id: string): Promise<Organization | undefined>;
  getBySlug(slug: string): Promise<Organization | undefined>;
  listForUser(userId: string): Promise<Organization[]>;
  upsert(org: Organization): Promise<Organization>;
  listMembers(organizationId: string): Promise<OrganizationMember[]>;
  upsertMember(member: OrganizationMember): Promise<OrganizationMember>;
}

export interface PlansRepository {
  listSupportedLocales(): Promise<SupportedLocale[]>;
  listPlans(): Promise<Plan[]>;
  getPlanById(planId: string): Promise<Plan | undefined>;
  getPlanByCode(code: PlanCode): Promise<Plan | undefined>;
  listPrices(planId?: string): Promise<PlanPrice[]>;
  listOffers(planId?: string): Promise<PlanOffer[]>;
  listEntitlements(planId: string): Promise<PlanEntitlement[]>;
  listAllEntitlements(): Promise<PlanEntitlement[]>;
}

export interface LibraryResourcesRepository {
  listAvailable(
    organizationId: string,
    resourceType?: LibraryResourceType,
  ): Promise<LibraryResource[]>;
  getById(id: string): Promise<LibraryResource | undefined>;
  upsert(resource: LibraryResource): Promise<LibraryResource>;
  deletePersonal(organizationId: string, id: string): Promise<void>;
}

export interface LibraryCategoriesRepository {
  listAvailable(
    organizationId: string,
    resourceType?: LibraryResourceType,
  ): Promise<LibraryCategory[]>;
  upsert(category: LibraryCategory): Promise<LibraryCategory>;
  deletePersonal(organizationId: string, id: string): Promise<void>;
}

export interface LibraryFavoritesRepository {
  listByUser(organizationId: string, userId: string): Promise<LibraryFavorite[]>;
  toggle(
    organizationId: string,
    userId: string,
    resourceId: string,
  ): Promise<boolean>;
}

export interface PageVersionsRepository {
  listByPage(organizationId: string, pageId: string): Promise<PageVersion[]>;
  getById(organizationId: string, id: string): Promise<PageVersion | undefined>;
  upsert(version: PageVersion): Promise<PageVersion>;
  delete(organizationId: string, id: string): Promise<void>;
}

export interface PublishedSnapshotsRepository {
  listByPage(organizationId: string, pageId: string): Promise<PublishedSnapshot[]>;
  getById(organizationId: string, id: string): Promise<PublishedSnapshot | undefined>;
  upsert(snapshot: PublishedSnapshot): Promise<PublishedSnapshot>;
  delete(organizationId: string, id: string): Promise<void>;
}

export interface FunnelSharesRepository {
  listByFunnel(organizationId: string, funnelId: string): Promise<FunnelShare[]>;
  getByToken(token: string): Promise<FunnelShare | undefined>;
  upsert(share: FunnelShare): Promise<FunnelShare>;
  delete(organizationId: string, id: string): Promise<void>;
}

export interface CustomDomainsRepository {
  listByOrganization(organizationId: string): Promise<CustomDomain[]>;
  getById(organizationId: string, id: string): Promise<CustomDomain | undefined>;
  getByDomain(domain: string): Promise<CustomDomain | undefined>;
  upsert(record: CustomDomain): Promise<CustomDomain>;
  delete(organizationId: string, id: string): Promise<void>;
  countByOrganization(organizationId: string): Promise<number>;
}

export interface EmailTemplatesRepository {
  listAvailable(organizationId: string): Promise<EmailTemplate[]>;
  upsert(template: EmailTemplate): Promise<EmailTemplate>;
  deletePersonal(organizationId: string, id: string): Promise<void>;
}

export interface WebhookEventsRepository {
  listAll(): Promise<WebhookEvent[]>;
  getByProviderEvent(provider: string, externalEventId: string): Promise<WebhookEvent | undefined>;
  upsert(event: WebhookEvent): Promise<WebhookEvent>;
}

export interface SuperAdminRepository {
  listAllOrganizations(): Promise<Organization[]>;
  listAllSubscriptions(): Promise<Subscription[]>;
  upsertSubscription(sub: Subscription): Promise<Subscription>;
  listAllPayments(): Promise<Payment[]>;
  upsertPayment(payment: Payment): Promise<Payment>;
  listAllMembers(): Promise<OrganizationMember[]>;
  listAllProfiles(): Promise<Profile[]>;
  listPlatformAdmins(): Promise<PlatformAdmin[]>;
  listAllContactsMeta(): Promise<Array<{ organization_id: string; is_locked_by_plan: boolean }>>;
  upsertEntitlement(entitlement: PlanEntitlement): Promise<PlanEntitlement>;
  listAuditLogs(): Promise<AuditLog[]>;
  appendAuditLog(entry: AuditLog): Promise<AuditLog>;
}

export interface TenantRepository<T extends TenantEntity> {
  listByOrganization(organizationId: string): Promise<T[]>;
  getById(organizationId: string, id: string): Promise<T | undefined>;
  upsert(record: T): Promise<T>;
  delete(organizationId: string, id: string): Promise<void>;
  countByOrganization(organizationId: string): Promise<number>;
}

export interface SystemRepository {
  getAllTableCounts(): Promise<Record<TableName, number>>;
  dumpAll(): Promise<Record<TableName, unknown[]>>;
  restoreAll(data: Partial<Record<TableName, unknown[]>>): Promise<void>;
  clearBusinessTables(): Promise<void>;
}

export interface RepositoryBundle {
  profiles: ProfilesRepository;
  organizations: OrganizationsRepository;
  plans: PlansRepository;
  system: SystemRepository;
  libraryResources: LibraryResourcesRepository;
  libraryCategories: LibraryCategoriesRepository;
  libraryFavorites: LibraryFavoritesRepository;
  pageVersions: PageVersionsRepository;
  publishedSnapshots: PublishedSnapshotsRepository;
  funnelShares: FunnelSharesRepository;
  funnels: TenantRepository<DatabaseSchema['funnels']>;
  funnelPages: TenantRepository<DatabaseSchema['funnel_pages']>;
  forms: TenantRepository<DatabaseSchema['forms']>;
  contacts: TenantRepository<DatabaseSchema['contacts']>;
  appointments: TenantRepository<DatabaseSchema['appointments']>;
  sales: TenantRepository<DatabaseSchema['sales']>;
  trackingEvents: TenantRepository<DatabaseSchema['tracking_events']>;
  mediaAssets: TenantRepository<DatabaseSchema['media_assets']>;
  subscriptions: TenantRepository<DatabaseSchema['subscriptions']>;
  virtualCards: TenantRepository<DatabaseSchema['virtual_cards']>;
  stylePresets: TenantRepository<DatabaseSchema['style_presets']>;
  pipelines: TenantRepository<DatabaseSchema['pipelines']>;
  pipelineStages: TenantRepository<DatabaseSchema['pipeline_stages']>;
  opportunities: TenantRepository<DatabaseSchema['opportunities']>;
  salePayments: TenantRepository<DatabaseSchema['sale_payments']>;
  activities: TenantRepository<DatabaseSchema['activities']>;
  contactEvents: TenantRepository<DatabaseSchema['contact_events']>;
  visitors: TenantRepository<DatabaseSchema['visitors']>;
  sessions: TenantRepository<DatabaseSchema['sessions']>;
  attribution: TenantRepository<DatabaseSchema['attribution']>;
  appointmentTypes: TenantRepository<DatabaseSchema['appointment_types']>;
  availabilityRules: TenantRepository<DatabaseSchema['availability_rules']>;
  blockedDates: TenantRepository<DatabaseSchema['blocked_dates']>;
  cardLinks: TenantRepository<DatabaseSchema['card_links']>;
  formSubmissions: TenantRepository<DatabaseSchema['form_submissions']>;
  consentRecords: TenantRepository<DatabaseSchema['consent_records']>;
  contactNotes: TenantRepository<DatabaseSchema['contact_notes']>;
  tags: TenantRepository<DatabaseSchema['tags']>;
  contactTags: TenantRepository<DatabaseSchema['contact_tags']>;
  customFieldDefinitions: TenantRepository<DatabaseSchema['custom_field_definitions']>;
  savedViews: TenantRepository<DatabaseSchema['saved_views']>;
  customDomains: CustomDomainsRepository;
  integrations: TenantRepository<DatabaseSchema['integrations']>;
  emailTemplates: EmailTemplatesRepository;
  emailLog: TenantRepository<DatabaseSchema['email_log']>;
  apiKeys: TenantRepository<DatabaseSchema['api_keys']>;
  outboundWebhooks: TenantRepository<DatabaseSchema['outbound_webhooks']>;
  payments: TenantRepository<DatabaseSchema['payments']>;
  webhookEvents: WebhookEventsRepository;
  superAdmin: SuperAdminRepository;
}
