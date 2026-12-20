'use client';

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
import type {
  OrganizationsRepository,
  PlansRepository,
  ProfilesRepository,
  RepositoryBundle,
  SystemRepository,
  TenantRepository,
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

export const localRepositories: RepositoryBundle = {
  profiles: localProfilesRepository,
  organizations: localOrganizationsRepository,
  plans: localPlansRepository,
  system: localSystemRepository,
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
  cardLinks: createLocalTenantRepository('card_links'),
  formSubmissions: createLocalTenantRepository('form_submissions'),
};
