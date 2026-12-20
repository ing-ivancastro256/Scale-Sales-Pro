import type {
  DatabaseSchema,
  Organization,
  OrganizationMember,
  Plan,
  PlanCode,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  Profile,
  SupportedLocale,
  TableName,
  TenantEntity,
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
  cardLinks: TenantRepository<DatabaseSchema['card_links']>;
  formSubmissions: TenantRepository<DatabaseSchema['form_submissions']>;
}
