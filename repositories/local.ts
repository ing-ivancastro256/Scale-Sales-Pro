'use client';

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
import {
  dbClearTables,
  dbDelete,
  dbDumpAllTables,
  dbGetAll,
  dbGetAllTableCounts,
  dbGetByKey,
  dbGetByOrg,
  dbPut,
  dbRestoreAllTables,
} from '@/lib/db/indexeddb';
import { ALL_TABLE_NAMES, GLOBAL_SEED_TABLES } from '@/lib/db/schema';
import { generateId, nowUtc } from '@/domain/ids';
import type {
  CustomDomainsRepository,
  EmailTemplatesRepository,
  FunnelSharesRepository,
  LibraryCategoriesRepository,
  LibraryFavoritesRepository,
  LibraryResourcesRepository,
  OrganizationsRepository,
  PageVersionsRepository,
  PlansRepository,
  ProfilesRepository,
  PublishedSnapshotsRepository,
  RepositoryBundle,
  SuperAdminRepository,
  SystemRepository,
  TenantRepository,
  WebhookEventsRepository,
} from './interfaces';

function createLocalTenantRepository<TTable extends TableName>(
  table: TTable,
): TenantRepository<DatabaseSchema[TTable] & TenantEntity> {
  return {
    async listByOrganization(organizationId: string) {
      const rows = await dbGetByOrg(table, organizationId);
      return rows as Array<DatabaseSchema[TTable] & TenantEntity>;
    },
    async getById(organizationId: string, id: string) {
      const row = await dbGetByKey(table, id);
      if (!row || (row as TenantEntity).organization_id !== organizationId) {
        return undefined;
      }
      return row as DatabaseSchema[TTable] & TenantEntity;
    },
    async upsert(record: DatabaseSchema[TTable] & TenantEntity) {
      await dbPut(table, record as DatabaseSchema[TTable]);
      return record;
    },
    async delete(organizationId: string, id: string) {
      const existing = await dbGetByKey(table, id);
      if (!existing || (existing as TenantEntity).organization_id !== organizationId) {
        return;
      }
      await dbDelete(table, id);
    },
    async countByOrganization(organizationId: string) {
      const rows = await dbGetByOrg(table, organizationId);
      return rows.length;
    },
  };
}

const localProfilesRepository: ProfilesRepository = {
  getById(id: string): Promise<Profile | undefined> {
    return dbGetByKey('profiles', id);
  },
  async getByEmail(email: string): Promise<Profile | undefined> {
    const normalized = email.trim().toLowerCase();
    const all = await dbGetAll('profiles');
    return all.find((p) => p.email.toLowerCase() === normalized);
  },
  upsert(profile: Profile): Promise<Profile> {
    return dbPut('profiles', profile);
  },
};

const localOrganizationsRepository: OrganizationsRepository = {
  getById(id: string): Promise<Organization | undefined> {
    return dbGetByKey('organizations', id);
  },
  async getBySlug(slug: string): Promise<Organization | undefined> {
    const all = await dbGetAll('organizations');
    return all.find((o) => o.slug === slug);
  },
  async listForUser(userId: string): Promise<Organization[]> {
    const members = await dbGetAll('organization_members');
    const orgIds = new Set(
      members
        .filter((m) => m.user_id === userId && m.status === 'active')
        .map((m) => m.organization_id),
    );
    const orgs = await dbGetAll('organizations');
    return orgs.filter((o) => orgIds.has(o.id));
  },
  upsert(org: Organization): Promise<Organization> {
    return dbPut('organizations', org);
  },
  async listMembers(organizationId: string): Promise<OrganizationMember[]> {
    return dbGetByOrg('organization_members', organizationId);
  },
  upsertMember(member: OrganizationMember): Promise<OrganizationMember> {
    return dbPut('organization_members', member);
  },
};

const localPlansRepository: PlansRepository = {
  listSupportedLocales(): Promise<SupportedLocale[]> {
    return dbGetAll('supported_locales');
  },
  async listPlans(): Promise<Plan[]> {
    const rows = await dbGetAll('plans');
    return rows.sort((a, b) => a.sort_order - b.sort_order);
  },
  getPlanById(planId: string): Promise<Plan | undefined> {
    return dbGetByKey('plans', planId);
  },
  async getPlanByCode(code: PlanCode): Promise<Plan | undefined> {
    const rows = await dbGetAll('plans');
    return rows.find((p) => p.code === code);
  },
  async listPrices(planId?: string): Promise<PlanPrice[]> {
    const rows = await dbGetAll('plan_prices');
    return planId ? rows.filter((p) => p.plan_id === planId) : rows;
  },
  async listOffers(planId?: string): Promise<PlanOffer[]> {
    const rows = await dbGetAll('plan_offers');
    return planId ? rows.filter((o) => o.plan_id === planId) : rows;
  },
  async listEntitlements(planId: string): Promise<PlanEntitlement[]> {
    const rows = await dbGetAll('plan_entitlements');
    return rows.filter((e) => e.plan_id === planId);
  },
  listAllEntitlements(): Promise<PlanEntitlement[]> {
    return dbGetAll('plan_entitlements');
  },
};

const localSystemRepository: SystemRepository = {
  getAllTableCounts: () => dbGetAllTableCounts(),
  dumpAll: () => dbDumpAllTables(),
  restoreAll: (data) => dbRestoreAllTables(data),
  async clearBusinessTables() {
    const globalSet = new Set<TableName>(GLOBAL_SEED_TABLES);
    const toClear = ALL_TABLE_NAMES.filter((t) => !globalSet.has(t));
    await dbClearTables(toClear);
  },
};

const localLibraryResourcesRepository: LibraryResourcesRepository = {
  async listAvailable(
    organizationId: string,
    resourceType?: LibraryResourceType,
  ): Promise<LibraryResource[]> {
    const all = await dbGetAll('library_resources');
    return all.filter((item) => {
      const visible = item.is_system || item.organization_id === organizationId;
      if (!visible) return false;
      if (resourceType && item.resource_type !== resourceType) return false;
      return true;
    });
  },
  getById(id: string): Promise<LibraryResource | undefined> {
    return dbGetByKey('library_resources', id);
  },
  upsert(resource: LibraryResource): Promise<LibraryResource> {
    return dbPut('library_resources', resource);
  },
  async deletePersonal(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('library_resources', id);
    if (!existing || existing.is_system || existing.organization_id !== organizationId) {
      return;
    }
    // Clean up orphaned favorites referencing this deleted personal resource
    const favorites = await dbGetByOrg('library_favorites', organizationId);
    for (const fav of favorites) {
      if (fav.resource_id === id) {
        await dbDelete('library_favorites', fav.id);
      }
    }
    await dbDelete('library_resources', id);
  },
};

const localLibraryCategoriesRepository: LibraryCategoriesRepository = {
  async listAvailable(
    organizationId: string,
    resourceType?: LibraryResourceType,
  ): Promise<LibraryCategory[]> {
    const all = await dbGetAll('library_categories');
    return all
      .filter((cat) => {
        const visible = cat.organization_id === null || cat.organization_id === organizationId;
        if (!visible) return false;
        if (resourceType && cat.resource_type !== resourceType) return false;
        return true;
      })
      .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  },
  upsert(category: LibraryCategory): Promise<LibraryCategory> {
    return dbPut('library_categories', category);
  },
  async deletePersonal(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('library_categories', id);
    if (!existing || existing.organization_id !== organizationId) {
      return;
    }
    await dbDelete('library_categories', id);
  },
};

const localLibraryFavoritesRepository: LibraryFavoritesRepository = {
  async listByUser(organizationId: string, userId: string): Promise<LibraryFavorite[]> {
    const rows = await dbGetByOrg('library_favorites', organizationId);
    return rows.filter((f) => f.user_id === userId);
  },
  async toggle(
    organizationId: string,
    userId: string,
    resourceId: string,
  ): Promise<boolean> {
    const rows = await dbGetByOrg('library_favorites', organizationId);
    const existing = rows.find((f) => f.user_id === userId && f.resource_id === resourceId);
    if (existing) {
      await dbDelete('library_favorites', existing.id);
      return false;
    }
    const ts = nowUtc();
    const next: LibraryFavorite = {
      id: generateId(),
      organization_id: organizationId,
      user_id: userId,
      resource_id: resourceId,
      created_at: ts,
      updated_at: ts,
    };
    await dbPut('library_favorites', next);
    return true;
  },
};

const localPageVersionsRepository: PageVersionsRepository = {
  async listByPage(organizationId: string, pageId: string): Promise<PageVersion[]> {
    const rows = await dbGetByOrg('page_versions', organizationId);
    return rows
      .filter((v) => v.page_id === pageId)
      .sort((a, b) => b.version_number - a.version_number || b.created_at.localeCompare(a.created_at));
  },
  async getById(organizationId: string, id: string): Promise<PageVersion | undefined> {
    const row = await dbGetByKey('page_versions', id);
    if (!row || row.organization_id !== organizationId) return undefined;
    return row;
  },
  upsert(version: PageVersion): Promise<PageVersion> {
    return dbPut('page_versions', version);
  },
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('page_versions', id);
    if (!existing || existing.organization_id !== organizationId) return;
    await dbDelete('page_versions', id);
  },
};

const localPublishedSnapshotsRepository: PublishedSnapshotsRepository = {
  async listByPage(organizationId: string, pageId: string): Promise<PublishedSnapshot[]> {
    const rows = await dbGetByOrg('published_snapshots', organizationId);
    return rows
      .filter((s) => s.page_id === pageId)
      .sort((a, b) => b.published_at.localeCompare(a.published_at));
  },
  async getById(organizationId: string, id: string): Promise<PublishedSnapshot | undefined> {
    const row = await dbGetByKey('published_snapshots', id);
    if (!row || row.organization_id !== organizationId) return undefined;
    return row;
  },
  upsert(snapshot: PublishedSnapshot): Promise<PublishedSnapshot> {
    return dbPut('published_snapshots', snapshot);
  },
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('published_snapshots', id);
    if (!existing || existing.organization_id !== organizationId) return;
    await dbDelete('published_snapshots', id);
  },
};

const localFunnelSharesRepository: FunnelSharesRepository = {
  async listByFunnel(organizationId: string, funnelId: string): Promise<FunnelShare[]> {
    const rows = await dbGetByOrg('funnel_shares', organizationId);
    return rows
      .filter((s) => s.funnel_id === funnelId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async getByToken(token: string): Promise<FunnelShare | undefined> {
    const trimmed = token.trim();
    if (!trimmed) return undefined;
    const all = await dbGetAll('funnel_shares');
    return all.find((s) => s.token === trimmed);
  },
  upsert(share: FunnelShare): Promise<FunnelShare> {
    return dbPut('funnel_shares', share);
  },
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('funnel_shares', id);
    if (!existing || existing.organization_id !== organizationId) return;
    await dbDelete('funnel_shares', id);
  },
};

const localCustomDomainsRepository: CustomDomainsRepository = {
  async listByOrganization(organizationId: string): Promise<CustomDomain[]> {
    const rows = await dbGetByOrg('custom_domains', organizationId);
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async getById(organizationId: string, id: string): Promise<CustomDomain | undefined> {
    const row = await dbGetByKey('custom_domains', id);
    if (!row || row.organization_id !== organizationId) return undefined;
    return row;
  },
  async getByDomain(domain: string): Promise<CustomDomain | undefined> {
    const normalized = domain.trim().toLowerCase();
    if (!normalized) return undefined;
    const all = await dbGetAll('custom_domains');
    return all.find((d) => d.domain.trim().toLowerCase() === normalized);
  },
  upsert(record: CustomDomain): Promise<CustomDomain> {
    return dbPut('custom_domains', record);
  },
  async delete(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('custom_domains', id);
    if (!existing || existing.organization_id !== organizationId) return;
    await dbDelete('custom_domains', id);
  },
  async countByOrganization(organizationId: string): Promise<number> {
    const rows = await dbGetByOrg('custom_domains', organizationId);
    return rows.length;
  },
};

const localEmailTemplatesRepository: EmailTemplatesRepository = {
  async listAvailable(organizationId: string): Promise<EmailTemplate[]> {
    const all = await dbGetAll('email_templates');
    return all.filter(
      (tpl) => tpl.is_system || tpl.organization_id === null || tpl.organization_id === organizationId,
    );
  },
  upsert(template: EmailTemplate): Promise<EmailTemplate> {
    return dbPut('email_templates', template);
  },
  async deletePersonal(organizationId: string, id: string): Promise<void> {
    const existing = await dbGetByKey('email_templates', id);
    if (!existing || existing.is_system || existing.organization_id !== organizationId) return;
    await dbDelete('email_templates', id);
  },
};

const localWebhookEventsRepository: WebhookEventsRepository = {
  async listAll(): Promise<WebhookEvent[]> {
    const rows = await dbGetAll('webhook_events');
    return rows.sort((a, b) => b.received_at.localeCompare(a.received_at));
  },
  async getByProviderEvent(
    provider: string,
    externalEventId: string,
  ): Promise<WebhookEvent | undefined> {
    const rows = await dbGetAll('webhook_events');
    const normalizedProvider = provider.trim().toLowerCase();
    const normalizedEventId = externalEventId.trim();
    return rows.find(
      (row) =>
        row.provider.trim().toLowerCase() === normalizedProvider &&
        row.external_event_id.trim() === normalizedEventId,
    );
  },
  upsert(event: WebhookEvent): Promise<WebhookEvent> {
    return dbPut('webhook_events', event);
  },
};

const localSuperAdminRepository: SuperAdminRepository = {
  async listAllOrganizations(): Promise<Organization[]> {
    const rows = await dbGetAll('organizations');
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  listAllSubscriptions(): Promise<Subscription[]> {
    return dbGetAll('subscriptions');
  },
  upsertSubscription(sub: Subscription): Promise<Subscription> {
    return dbPut('subscriptions', sub);
  },
  async listAllPayments(): Promise<Payment[]> {
    const rows = await dbGetAll('payments');
    return rows.sort((a, b) => (b.paid_at ?? b.created_at).localeCompare(a.paid_at ?? a.created_at));
  },
  upsertPayment(payment: Payment): Promise<Payment> {
    return dbPut('payments', payment);
  },
  listAllMembers(): Promise<OrganizationMember[]> {
    return dbGetAll('organization_members');
  },
  listAllProfiles(): Promise<Profile[]> {
    return dbGetAll('profiles');
  },
  listPlatformAdmins(): Promise<PlatformAdmin[]> {
    return dbGetAll('platform_admins');
  },
  async listAllContactsMeta(): Promise<Array<{ organization_id: string; is_locked_by_plan: boolean }>> {
    const rows = await dbGetAll('contacts');
    return rows.map((c) => ({
      organization_id: c.organization_id,
      is_locked_by_plan: c.is_locked_by_plan,
    }));
  },
  upsertEntitlement(entitlement: PlanEntitlement): Promise<PlanEntitlement> {
    return dbPut('plan_entitlements', entitlement);
  },
  async listAuditLogs(): Promise<AuditLog[]> {
    const rows = await dbGetAll('audit_log');
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  appendAuditLog(entry: AuditLog): Promise<AuditLog> {
    return dbPut('audit_log', entry);
  },
};

export const localRepositories: RepositoryBundle = {
  profiles: localProfilesRepository,
  organizations: localOrganizationsRepository,
  plans: localPlansRepository,
  system: localSystemRepository,
  libraryResources: localLibraryResourcesRepository,
  libraryCategories: localLibraryCategoriesRepository,
  libraryFavorites: localLibraryFavoritesRepository,
  pageVersions: localPageVersionsRepository,
  publishedSnapshots: localPublishedSnapshotsRepository,
  funnelShares: localFunnelSharesRepository,
  funnels: createLocalTenantRepository('funnels'),
  funnelPages: createLocalTenantRepository('funnel_pages'),
  forms: createLocalTenantRepository('forms'),
  contacts: createLocalTenantRepository('contacts'),
  appointments: createLocalTenantRepository('appointments'),
  sales: createLocalTenantRepository('sales'),
  trackingEvents: createLocalTenantRepository('tracking_events'),
  mediaAssets: createLocalTenantRepository('media_assets'),
  subscriptions: createLocalTenantRepository('subscriptions'),
  virtualCards: createLocalTenantRepository('virtual_cards'),
  stylePresets: createLocalTenantRepository('style_presets'),
  pipelines: createLocalTenantRepository('pipelines'),
  pipelineStages: createLocalTenantRepository('pipeline_stages'),
  opportunities: createLocalTenantRepository('opportunities'),
  salePayments: createLocalTenantRepository('sale_payments'),
  activities: createLocalTenantRepository('activities'),
  contactEvents: createLocalTenantRepository('contact_events'),
  visitors: createLocalTenantRepository('visitors'),
  sessions: createLocalTenantRepository('sessions'),
  attribution: createLocalTenantRepository('attribution'),
  appointmentTypes: createLocalTenantRepository('appointment_types'),
  availabilityRules: createLocalTenantRepository('availability_rules'),
  blockedDates: createLocalTenantRepository('blocked_dates'),
  cardLinks: createLocalTenantRepository('card_links'),
  formSubmissions: createLocalTenantRepository('form_submissions'),
  consentRecords: createLocalTenantRepository('consent_records'),
  contactNotes: createLocalTenantRepository('contact_notes'),
  tags: createLocalTenantRepository('tags'),
  contactTags: createLocalTenantRepository('contact_tags'),
  customFieldDefinitions: createLocalTenantRepository('custom_field_definitions'),
  savedViews: createLocalTenantRepository('saved_views'),
  customDomains: localCustomDomainsRepository,
  integrations: createLocalTenantRepository('integrations'),
  emailTemplates: localEmailTemplatesRepository,
  emailLog: createLocalTenantRepository('email_log'),
  apiKeys: createLocalTenantRepository('api_keys'),
  outboundWebhooks: createLocalTenantRepository('outbound_webhooks'),
  payments: createLocalTenantRepository('payments'),
  webhookEvents: localWebhookEventsRepository,
  superAdmin: localSuperAdminRepository,
};
