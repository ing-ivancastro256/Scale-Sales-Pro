'use client';

import type {
  AuditLog,
  Organization,
  OrganizationMember,
  Payment,
  Plan,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  PlatformAdmin,
  Profile,
  Subscription,
  WebhookEvent,
} from '@/types/database';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { reconcileOrgContactLocks } from '@/services/crm';

export interface SuperAdminDataset {
  organizations: Organization[];
  subscriptions: Subscription[];
  payments: Payment[];
  members: OrganizationMember[];
  profiles: Profile[];
  platformAdmins: PlatformAdmin[];
  contactsMeta: Array<{ organization_id: string; is_locked_by_plan: boolean }>;
  webhookEvents: WebhookEvent[];
  auditLogs: AuditLog[];
}

function isoMonthsAgo(monthsAgo: number, day = 12): string {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - monthsAgo);
  d.setUTCDate(Math.min(day, 26));
  d.setUTCHours(15, 0, 0, 0);
  return d.toISOString();
}

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(14, 0, 0, 0);
  return d.toISOString();
}

const DEMO_SAAS_IDS = {
  orgAndes: '20000000-0000-4000-8000-000000000001',
  orgImpulso: '20000000-0000-4000-8000-000000000002',
  orgNorte: '20000000-0000-4000-8000-000000000003',
  orgCumbre: '20000000-0000-4000-8000-000000000004',
  orgSolstice: '20000000-0000-4000-8000-000000000005',
  subAndes: '21000000-0000-4000-8000-000000000001',
  subImpulso: '21000000-0000-4000-8000-000000000002',
  subNorte: '21000000-0000-4000-8000-000000000003',
  subCumbre: '21000000-0000-4000-8000-000000000004',
  subSolstice: '21000000-0000-4000-8000-000000000005',
  auditInit: '23000000-0000-4000-8000-000000000001',
} as const;

export async function ensureSuperAdminDemoData(
  plans: Plan[],
  planPrices: PlanPrice[],
  planOffers: PlanOffer[],
): Promise<void> {
  const existingOrgs = await localRepositories.superAdmin.listAllOrganizations();
  if (existingOrgs.some((o) => o.id === DEMO_SAAS_IDS.orgAndes)) return;

  const freePlan = plans.find((p) => p.code === 'free');
  const starterPlan = plans.find((p) => p.code === 'starter');
  const proPlan = plans.find((p) => p.code === 'pro');
  if (!freePlan || !starterPlan || !proPlan) return;

  const starterOffer = planOffers.find((o) => o.plan_id === starterPlan.id && o.is_active) ?? null;
  const starterMonth = planPrices.find(
    (p) => p.plan_id === starterPlan.id && p.billing_interval === 'month',
  );
  const proMonth = planPrices.find(
    (p) => p.plan_id === proPlan.id && p.billing_interval === 'month',
  );
  const proYear = planPrices.find(
    (p) => p.plan_id === proPlan.id && p.billing_interval === 'year',
  );

  const demoOrgs: Organization[] = [
    {
      id: DEMO_SAAS_IDS.orgAndes,
      name: 'Andes Growth Lab',
      slug: 'andes-growth-lab',
      status: 'active',
      locale: 'es',
      default_timezone: 'America/Lima',
      default_currency: 'USD',
      plan_id: proPlan.id,
      referred_by_affiliate_id: null,
      referral_code_used: null,
      brand_name: null,
      brand_logo_path: null,
      brand_primary_color: null,
      created_at: isoMonthsAgo(4, 10),
      updated_at: isoDaysAgo(6),
    },
    {
      id: DEMO_SAAS_IDS.orgImpulso,
      name: 'Impulso Consultores',
      slug: 'impulso-consultores',
      status: 'active',
      locale: 'es',
      default_timezone: 'America/Mexico_City',
      default_currency: 'USD',
      plan_id: starterPlan.id,
      referred_by_affiliate_id: null,
      referral_code_used: null,
      brand_name: null,
      brand_logo_path: null,
      brand_primary_color: null,
      created_at: isoMonthsAgo(2, 8),
      updated_at: isoDaysAgo(14),
    },
    {
      id: DEMO_SAAS_IDS.orgNorte,
      name: 'Norte Funnel Co.',
      slug: 'norte-funnel-co',
      status: 'active',
      locale: 'en',
      default_timezone: 'America/New_York',
      default_currency: 'USD',
      plan_id: proPlan.id,
      referred_by_affiliate_id: null,
      referral_code_used: null,
      brand_name: null,
      brand_logo_path: null,
      brand_primary_color: null,
      created_at: isoMonthsAgo(3, 18),
      updated_at: isoDaysAgo(3),
    },
    {
      id: DEMO_SAAS_IDS.orgCumbre,
      name: 'Cumbre Academy',
      slug: 'cumbre-academy',
      status: 'active',
      locale: 'es',
      default_timezone: 'America/Bogota',
      default_currency: 'USD',
      plan_id: starterPlan.id,
      referred_by_affiliate_id: null,
      referral_code_used: null,
      brand_name: null,
      brand_logo_path: null,
      brand_primary_color: null,
      created_at: isoDaysAgo(19),
      updated_at: isoDaysAgo(4),
    },
    {
      id: DEMO_SAAS_IDS.orgSolstice,
      name: 'Solstice Coaching',
      slug: 'solstice-coaching',
      status: 'suspended',
      locale: 'en',
      default_timezone: 'Europe/Madrid',
      default_currency: 'USD',
      plan_id: freePlan.id,
      referred_by_affiliate_id: null,
      referral_code_used: null,
      brand_name: null,
      brand_logo_path: null,
      brand_primary_color: null,
      created_at: isoMonthsAgo(2, 21),
      updated_at: isoDaysAgo(9),
    },
  ];

  const demoSubs: Subscription[] = [
    {
      id: DEMO_SAAS_IDS.subAndes,
      organization_id: DEMO_SAAS_IDS.orgAndes,
      plan_id: proPlan.id,
      status: 'active',
      billing_interval: 'month',
      payment_provider: 'hotmart',
      external_subscription_id: 'ht-sub-andes01',
      external_customer_ref: 'cust-andes',
      offer_id: null,
      current_period_start: isoDaysAgo(6),
      current_period_end: isoDaysAgo(-24),
      cancel_at_period_end: false,
      canceled_at: null,
      referred_by_affiliate_id: null,
      created_at: isoMonthsAgo(4, 10),
      updated_at: isoDaysAgo(6),
    },
    {
      id: DEMO_SAAS_IDS.subImpulso,
      organization_id: DEMO_SAAS_IDS.orgImpulso,
      plan_id: starterPlan.id,
      status: 'past_due',
      billing_interval: 'month',
      payment_provider: 'hotmart',
      external_subscription_id: 'ht-sub-impulso02',
      external_customer_ref: 'cust-impulso',
      offer_id: null,
      current_period_start: isoMonthsAgo(1, 8),
      current_period_end: isoDaysAgo(2),
      cancel_at_period_end: false,
      canceled_at: null,
      referred_by_affiliate_id: null,
      created_at: isoMonthsAgo(2, 8),
      updated_at: isoDaysAgo(2),
    },
    {
      id: DEMO_SAAS_IDS.subNorte,
      organization_id: DEMO_SAAS_IDS.orgNorte,
      plan_id: proPlan.id,
      status: 'active',
      billing_interval: 'year',
      payment_provider: 'hotmart',
      external_subscription_id: 'ht-sub-norte03',
      external_customer_ref: 'cust-norte',
      offer_id: null,
      current_period_start: isoMonthsAgo(3, 18),
      current_period_end: isoDaysAgo(-270),
      cancel_at_period_end: false,
      canceled_at: null,
      referred_by_affiliate_id: null,
      created_at: isoMonthsAgo(3, 18),
      updated_at: isoMonthsAgo(3, 18),
    },
    {
      id: DEMO_SAAS_IDS.subCumbre,
      organization_id: DEMO_SAAS_IDS.orgCumbre,
      plan_id: starterPlan.id,
      status: 'active',
      billing_interval: 'month',
      payment_provider: 'hotmart',
      external_subscription_id: 'ht-sub-cumbre04',
      external_customer_ref: 'cust-cumbre',
      offer_id: starterOffer?.id ?? null,
      current_period_start: isoDaysAgo(19),
      current_period_end: isoDaysAgo(-71),
      cancel_at_period_end: false,
      canceled_at: null,
      referred_by_affiliate_id: null,
      created_at: isoDaysAgo(19),
      updated_at: isoDaysAgo(19),
    },
    {
      id: DEMO_SAAS_IDS.subSolstice,
      organization_id: DEMO_SAAS_IDS.orgSolstice,
      plan_id: starterPlan.id,
      status: 'canceled',
      billing_interval: 'month',
      payment_provider: 'hotmart',
      external_subscription_id: 'ht-sub-solstice05',
      external_customer_ref: 'cust-solstice',
      offer_id: null,
      current_period_start: isoMonthsAgo(2, 21),
      current_period_end: isoDaysAgo(9),
      cancel_at_period_end: true,
      canceled_at: isoDaysAgo(9),
      referred_by_affiliate_id: null,
      created_at: isoMonthsAgo(2, 21),
      updated_at: isoDaysAgo(9),
    },
  ];

  const demoPayments: Payment[] = [
    {
      id: '22000000-0000-4000-8000-000000000001',
      organization_id: DEMO_SAAS_IDS.orgAndes,
      subscription_id: DEMO_SAAS_IDS.subAndes,
      amount_cents: proMonth?.amount_cents ?? 7900,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-001',
      paid_at: isoMonthsAgo(3, 10),
      created_at: isoMonthsAgo(3, 10),
      updated_at: isoMonthsAgo(3, 10),
    },
    {
      id: '22000000-0000-4000-8000-000000000002',
      organization_id: DEMO_SAAS_IDS.orgAndes,
      subscription_id: DEMO_SAAS_IDS.subAndes,
      amount_cents: proMonth?.amount_cents ?? 7900,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-002',
      paid_at: isoMonthsAgo(2, 10),
      created_at: isoMonthsAgo(2, 10),
      updated_at: isoMonthsAgo(2, 10),
    },
    {
      id: '22000000-0000-4000-8000-000000000003',
      organization_id: DEMO_SAAS_IDS.orgAndes,
      subscription_id: DEMO_SAAS_IDS.subAndes,
      amount_cents: proMonth?.amount_cents ?? 7900,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-003',
      paid_at: isoMonthsAgo(1, 10),
      created_at: isoMonthsAgo(1, 10),
      updated_at: isoMonthsAgo(1, 10),
    },
    {
      id: '22000000-0000-4000-8000-000000000004',
      organization_id: DEMO_SAAS_IDS.orgAndes,
      subscription_id: DEMO_SAAS_IDS.subAndes,
      amount_cents: proMonth?.amount_cents ?? 7900,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-004',
      paid_at: isoDaysAgo(6),
      created_at: isoDaysAgo(6),
      updated_at: isoDaysAgo(6),
    },
    {
      id: '22000000-0000-4000-8000-000000000005',
      organization_id: DEMO_SAAS_IDS.orgImpulso,
      subscription_id: DEMO_SAAS_IDS.subImpulso,
      amount_cents: starterMonth?.amount_cents ?? 2900,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-005',
      paid_at: isoMonthsAgo(2, 8),
      created_at: isoMonthsAgo(2, 8),
      updated_at: isoMonthsAgo(2, 8),
    },
    {
      id: '22000000-0000-4000-8000-000000000006',
      organization_id: DEMO_SAAS_IDS.orgNorte,
      subscription_id: DEMO_SAAS_IDS.subNorte,
      amount_cents: proYear?.amount_cents ?? 79000,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-006',
      paid_at: isoMonthsAgo(3, 18),
      created_at: isoMonthsAgo(3, 18),
      updated_at: isoMonthsAgo(3, 18),
    },
    {
      id: '22000000-0000-4000-8000-000000000007',
      organization_id: DEMO_SAAS_IDS.orgCumbre,
      subscription_id: DEMO_SAAS_IDS.subCumbre,
      amount_cents: starterOffer?.offer_amount_cents ?? 2000,
      currency: 'USD',
      status: 'paid',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-007',
      paid_at: isoDaysAgo(19),
      created_at: isoDaysAgo(19),
      updated_at: isoDaysAgo(19),
    },
    {
      id: '22000000-0000-4000-8000-000000000008',
      organization_id: DEMO_SAAS_IDS.orgSolstice,
      subscription_id: DEMO_SAAS_IDS.subSolstice,
      amount_cents: starterMonth?.amount_cents ?? 2900,
      currency: 'USD',
      status: 'refunded',
      payment_provider: 'hotmart',
      external_payment_id: 'ht-demo-pay-008',
      paid_at: isoDaysAgo(12),
      created_at: isoDaysAgo(12),
      updated_at: isoDaysAgo(9),
    },
  ];

  const initAudit: AuditLog = {
    id: DEMO_SAAS_IDS.auditInit,
    organization_id: DEMO_SAAS_IDS.orgSolstice,
    actor_user_id: null,
    action: 'organization_suspended',
    entity_type: 'organizations',
    entity_id: DEMO_SAAS_IDS.orgSolstice,
    before: { status: 'active' },
    after: { status: 'suspended', reason: 'Demo: reembolso Hotmart procesado.' },
    ip_address: '127.0.0.1 (demo)',
    created_at: isoDaysAgo(9),
  };

  await Promise.all([
    ...demoOrgs.map((o) => localRepositories.organizations.upsert(o)),
    ...demoSubs.map((s) => localRepositories.superAdmin.upsertSubscription(s)),
    ...demoPayments.map((p) => localRepositories.superAdmin.upsertPayment(p)),
    localRepositories.superAdmin.appendAuditLog(initAudit),
  ]);
}

export async function loadSuperAdminDataset(): Promise<SuperAdminDataset> {
  const [
    organizations,
    subscriptions,
    payments,
    members,
    profiles,
    platformAdmins,
    contactsMeta,
    webhookEvents,
    auditLogs,
  ] = await Promise.all([
    localRepositories.superAdmin.listAllOrganizations(),
    localRepositories.superAdmin.listAllSubscriptions(),
    localRepositories.superAdmin.listAllPayments(),
    localRepositories.superAdmin.listAllMembers(),
    localRepositories.superAdmin.listAllProfiles(),
    localRepositories.superAdmin.listPlatformAdmins(),
    localRepositories.superAdmin.listAllContactsMeta(),
    localRepositories.webhookEvents.listAll(),
    localRepositories.superAdmin.listAuditLogs(),
  ]);

  return {
    organizations,
    subscriptions,
    payments,
    members,
    profiles,
    platformAdmins,
    contactsMeta,
    webhookEvents,
    auditLogs,
  };
}

export async function updateOrganizationStatusAdmin(params: {
  org: Organization;
  nextStatus: 'active' | 'suspended';
  reason: string;
  actorUserId: string | null;
}): Promise<void> {
  const { org, nextStatus, reason, actorUserId } = params;
  const ts = nowUtc();
  const updated: Organization = { ...org, status: nextStatus, updated_at: ts };
  const audit: AuditLog = {
    id: generateId(),
    organization_id: org.id,
    actor_user_id: actorUserId,
    action: nextStatus === 'suspended' ? 'organization_suspended' : 'organization_reactivated',
    entity_type: 'organizations',
    entity_id: org.id,
    before: { status: org.status },
    after: { status: nextStatus, reason: reason.trim() },
    ip_address: 'local-phase-a',
    created_at: ts,
  };

  await Promise.all([
    localRepositories.organizations.upsert(updated),
    localRepositories.superAdmin.appendAuditLog(audit),
  ]);
}

export async function changeOrganizationPlanAdmin(params: {
  org: Organization;
  targetPlan: Plan;
  existingSubscription: Subscription | null;
  allEntitlements: PlanEntitlement[];
  reason: string;
  actorUserId: string | null;
}): Promise<number> {
  const { org, targetPlan, existingSubscription, allEntitlements, reason, actorUserId } = params;
  const ts = nowUtc();

  const updatedOrg: Organization = { ...org, plan_id: targetPlan.id, updated_at: ts };
  const nextSub: Subscription = existingSubscription
    ? {
        ...existingSubscription,
        plan_id: targetPlan.id,
        status: 'active',
        updated_at: ts,
      }
    : {
        id: generateId(),
        organization_id: org.id,
        plan_id: targetPlan.id,
        status: 'active',
        billing_interval: 'month',
        payment_provider: 'manual',
        external_subscription_id: `admin-manual-${org.id.slice(0, 8)}`,
        external_customer_ref: null,
        offer_id: null,
        current_period_start: ts,
        current_period_end: null,
        cancel_at_period_end: false,
        canceled_at: null,
        referred_by_affiliate_id: null,
        created_at: ts,
        updated_at: ts,
      };

  const audit: AuditLog = {
    id: generateId(),
    organization_id: org.id,
    actor_user_id: actorUserId,
    action: 'organization_plan_changed',
    entity_type: 'organizations',
    entity_id: org.id,
    before: { plan_id: org.plan_id, subscription_status: existingSubscription?.status ?? null },
    after: {
      plan_id: targetPlan.id,
      plan_code: targetPlan.code,
      reason: reason.trim(),
    },
    ip_address: 'local-phase-a',
    created_at: ts,
  };

  await Promise.all([
    localRepositories.organizations.upsert(updatedOrg),
    localRepositories.superAdmin.upsertSubscription(nextSub),
    localRepositories.superAdmin.appendAuditLog(audit),
  ]);

  const targetEnts = allEntitlements.filter((e) => e.plan_id === targetPlan.id);
  return reconcileOrgContactLocks(org.id, targetEnts);
}

export async function updatePlanEntitlementAdmin(params: {
  entitlement: PlanEntitlement;
  updates: Pick<PlanEntitlement, 'value_int' | 'value_bool' | 'is_unlimited'>;
  reason: string;
  actorUserId: string | null;
}): Promise<void> {
  const { entitlement, updates, reason, actorUserId } = params;
  const ts = nowUtc();
  const next: PlanEntitlement = {
    ...entitlement,
    ...updates,
    updated_at: ts,
  };

  const audit: AuditLog = {
    id: generateId(),
    organization_id: null,
    actor_user_id: actorUserId,
    action: 'plan_entitlement_updated',
    entity_type: 'plan_entitlements',
    entity_id: entitlement.id,
    before: {
      key: entitlement.key,
      plan_id: entitlement.plan_id,
      value_int: entitlement.value_int,
      value_bool: entitlement.value_bool,
      is_unlimited: entitlement.is_unlimited,
    },
    after: {
      key: next.key,
      plan_id: next.plan_id,
      value_int: next.value_int,
      value_bool: next.value_bool,
      is_unlimited: next.is_unlimited,
      reason: reason.trim(),
    },
    ip_address: 'local-phase-a',
    created_at: ts,
  };

  await Promise.all([
    localRepositories.superAdmin.upsertEntitlement(next),
    localRepositories.superAdmin.appendAuditLog(audit),
  ]);
}

export async function logExceptionalSupportAccess(params: {
  org: Organization;
  reason: string;
  actorUserId: string | null;
}): Promise<void> {
  const ts = nowUtc();
  const audit: AuditLog = {
    id: generateId(),
    organization_id: params.org.id,
    actor_user_id: params.actorUserId,
    action: 'support_mode_logged',
    entity_type: 'organizations',
    entity_id: params.org.id,
    before: { privacy_boundary: 'no_client_data_exposed' },
    after: {
      mode: 'exceptional_server_only_phase_b',
      reason: params.reason.trim(),
    },
    ip_address: 'local-phase-a',
    created_at: ts,
  };
  await localRepositories.superAdmin.appendAuditLog(audit);
}
