'use client';

import type {
  Contact,
  Organization,
  Payment,
  Plan,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  Subscription,
  WebhookEvent,
} from '@/types/database';
import {
  addMonthsUtc,
  computeEffectiveCheckoutAmount,
  type BillingInterval,
  type SimulatedHotmartEventType,
} from '@/domain/billing';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { reconcileOrgContactLocks } from '@/services/crm';

export interface BillingDataset {
  subscription: Subscription | null;
  payments: Payment[];
  webhookEvents: WebhookEvent[];
  contacts: Contact[];
}

export async function loadBillingDataset(organizationId: string): Promise<BillingDataset> {
  const [subscriptions, payments, allWebhooks, contacts] = await Promise.all([
    localRepositories.subscriptions.listByOrganization(organizationId),
    localRepositories.payments.listByOrganization(organizationId),
    localRepositories.webhookEvents.listAll(),
    localRepositories.contacts.listByOrganization(organizationId),
  ]);

  const sortedSubs = [...subscriptions].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );
  const sortedPayments = [...payments].sort((a, b) =>
    (b.paid_at ?? b.created_at).localeCompare(a.paid_at ?? a.created_at),
  );
  const orgWebhooks = allWebhooks.filter((ev) => {
    const orgRef = ev.payload.organization_id;
    return orgRef === organizationId || orgRef === undefined;
  });

  return {
    subscription: sortedSubs[0] ?? null,
    payments: sortedPayments,
    webhookEvents: orgWebhooks,
    contacts,
  };
}

async function syncOrgPlan(organizationId: string, targetPlanId: string): Promise<Organization | null> {
  const org = await localRepositories.organizations.getById(organizationId);
  if (!org) return null;
  const updated: Organization = {
    ...org,
    plan_id: targetPlanId,
    updated_at: nowUtc(),
  };
  await localRepositories.organizations.upsert(updated);
  return updated;
}

export interface SimulateCheckoutResult {
  ok: true;
  duplicate: boolean;
  subscription: Subscription | null;
  payment: Payment | null;
  webhookEvent: WebhookEvent;
  lockChanges: number;
}

export async function simulateHotmartCheckout(params: {
  organizationId: string;
  targetPlan: Plan;
  billingInterval: BillingInterval;
  useActivationOffer: boolean;
  existingSubscription: Subscription | null;
  planPrices: PlanPrice[];
  planOffers: PlanOffer[];
  allEntitlements: PlanEntitlement[];
  externalEventId?: string;
}): Promise<SimulateCheckoutResult> {
  const {
    organizationId,
    targetPlan,
    billingInterval,
    useActivationOffer,
    existingSubscription,
    planPrices,
    planOffers,
    allEntitlements,
  } = params;

  const eventId = params.externalEventId?.trim() || `ht-evt-${generateId().slice(0, 8)}`;
  const existingEvent = await localRepositories.webhookEvents.getByProviderEvent(
    'hotmart',
    eventId,
  );
  if (existingEvent) {
    return {
      ok: true,
      duplicate: true,
      subscription: existingSubscription,
      payment: null,
      webhookEvent: existingEvent,
      lockChanges: 0,
    };
  }

  const ts = nowUtc();
  const hasAffiliate = Boolean(existingSubscription?.referred_by_affiliate_id);
  const pricing = computeEffectiveCheckoutAmount({
    planId: targetPlan.id,
    billingInterval,
    planPrices,
    planOffers,
    useActivationOffer,
    hasAffiliateReferral: hasAffiliate,
  });

  const periodEnd =
    targetPlan.code === 'free' ? null : addMonthsUtc(ts, pricing.durationMonths);
  const subId = existingSubscription?.id ?? generateId();
  const externalSubId =
    existingSubscription?.payment_provider === 'hotmart' &&
    existingSubscription.external_subscription_id
      ? existingSubscription.external_subscription_id
      : `ht-sub-${organizationId.slice(0, 8)}`;

  const subscription: Subscription = {
    id: subId,
    organization_id: organizationId,
    plan_id: targetPlan.id,
    status: 'active',
    billing_interval: billingInterval,
    payment_provider: 'hotmart',
    external_subscription_id: externalSubId,
    external_customer_ref: existingSubscription?.external_customer_ref ?? `cust-${organizationId.slice(0, 8)}`,
    offer_id: pricing.appliedOffer?.id ?? null,
    current_period_start: ts,
    current_period_end: periodEnd,
    cancel_at_period_end: false,
    canceled_at: null,
    referred_by_affiliate_id: existingSubscription?.referred_by_affiliate_id ?? null,
    created_at: existingSubscription?.created_at ?? ts,
    updated_at: ts,
  };

  const payment: Payment = {
    id: generateId(),
    organization_id: organizationId,
    subscription_id: subscription.id,
    amount_cents: pricing.amountCents,
    currency: pricing.currency,
    status: 'paid',
    payment_provider: 'hotmart',
    external_payment_id: `ht-pay-${generateId().slice(0, 8)}`,
    paid_at: ts,
    created_at: ts,
    updated_at: ts,
  };

  const webhookEvent: WebhookEvent = {
    id: generateId(),
    provider: 'hotmart',
    external_event_id: eventId,
    event_type: 'PURCHASE_APPROVED',
    payload: {
      organization_id: organizationId,
      subscription_id: subscription.id,
      external_subscription_id: externalSubId,
      external_payment_id: payment.external_payment_id,
      plan_code: targetPlan.code,
      billing_interval: billingInterval,
      offer_code: pricing.appliedOffer?.code ?? null,
      amount_cents: pricing.amountCents,
      currency: pricing.currency,
      simulated: true,
    },
    status: 'processed',
    received_at: ts,
    processed_at: ts,
  };

  await Promise.all([
    localRepositories.subscriptions.upsert(subscription),
    localRepositories.payments.upsert(payment),
    localRepositories.webhookEvents.upsert(webhookEvent),
    syncOrgPlan(organizationId, targetPlan.id),
  ]);

  const targetEntitlements = allEntitlements.filter((e) => e.plan_id === targetPlan.id);
  const lockChanges = await reconcileOrgContactLocks(organizationId, targetEntitlements);

  return {
    ok: true,
    duplicate: false,
    subscription,
    payment,
    webhookEvent,
    lockChanges,
  };
}

export async function switchToFreePlan(params: {
  organizationId: string;
  existingSubscription: Subscription | null;
  allPlans: Plan[];
  allEntitlements: PlanEntitlement[];
}): Promise<{ ok: boolean; subscription: Subscription | null; lockChanges: number }> {
  const freePlan = params.allPlans.find((p) => p.code === 'free');
  if (!freePlan) {
    return { ok: false, subscription: params.existingSubscription, lockChanges: 0 };
  }

  const ts = nowUtc();
  const subscription: Subscription = {
    id: params.existingSubscription?.id ?? generateId(),
    organization_id: params.organizationId,
    plan_id: freePlan.id,
    status: 'active',
    billing_interval: 'month',
    payment_provider: 'manual',
    external_subscription_id:
      params.existingSubscription?.external_subscription_id ?? `free-${params.organizationId.slice(0, 8)}`,
    external_customer_ref: params.existingSubscription?.external_customer_ref ?? null,
    offer_id: null,
    current_period_start: ts,
    current_period_end: null,
    cancel_at_period_end: false,
    canceled_at: params.existingSubscription?.plan_id !== freePlan.id ? ts : null,
    referred_by_affiliate_id: params.existingSubscription?.referred_by_affiliate_id ?? null,
    created_at: params.existingSubscription?.created_at ?? ts,
    updated_at: ts,
  };

  await Promise.all([
    localRepositories.subscriptions.upsert(subscription),
    syncOrgPlan(params.organizationId, freePlan.id),
  ]);

  const freeEntitlements = params.allEntitlements.filter((e) => e.plan_id === freePlan.id);
  const lockChanges = await reconcileOrgContactLocks(params.organizationId, freeEntitlements);

  return { ok: true, subscription, lockChanges };
}

export async function simulateHotmartWebhookEvent(params: {
  organizationId: string;
  eventType: SimulatedHotmartEventType;
  subscription: Subscription;
  allPlans: Plan[];
  planPrices: PlanPrice[];
  allEntitlements: PlanEntitlement[];
  externalEventId?: string;
}): Promise<{
  ok: true;
  duplicate: boolean;
  webhookEvent: WebhookEvent;
  subscription: Subscription;
  lockChanges: number;
}> {
  const { organizationId, eventType, subscription, allPlans, planPrices, allEntitlements } = params;
  const eventId = params.externalEventId?.trim() || `ht-evt-${generateId().slice(0, 8)}`;

  const existingEvent = await localRepositories.webhookEvents.getByProviderEvent(
    'hotmart',
    eventId,
  );
  if (existingEvent) {
    return {
      ok: true,
      duplicate: true,
      webhookEvent: existingEvent,
      subscription,
      lockChanges: 0,
    };
  }

  const ts = nowUtc();
  let nextSub: Subscription = { ...subscription, updated_at: ts };
  let lockChanges = 0;

  const currentPlan = allPlans.find((p) => p.id === subscription.plan_id) ?? null;
  const freePlan = allPlans.find((p) => p.code === 'free') ?? null;

  if (eventType === 'PURCHASE_APPROVED' || eventType === 'SUBSCRIPTION_RENEWED') {
    const baseEnd =
      eventType === 'SUBSCRIPTION_RENEWED' && subscription.current_period_end
        ? subscription.current_period_end
        : ts;
    const months = subscription.billing_interval === 'year' ? 12 : 1;
    nextSub = {
      ...nextSub,
      status: 'active',
      payment_provider: 'hotmart',
      cancel_at_period_end: false,
      canceled_at: null,
      offer_id: eventType === 'SUBSCRIPTION_RENEWED' ? null : nextSub.offer_id,
      current_period_start: eventType === 'SUBSCRIPTION_RENEWED' ? baseEnd : ts,
      current_period_end:
        currentPlan?.code === 'free' ? null : addMonthsUtc(baseEnd, months),
    };

    const recurringPrice = planPrices.find(
      (p) =>
        p.plan_id === nextSub.plan_id &&
        p.billing_interval === nextSub.billing_interval &&
        p.is_active,
    );

    if (recurringPrice && currentPlan?.code !== 'free') {
      const payment: Payment = {
        id: generateId(),
        organization_id: organizationId,
        subscription_id: nextSub.id,
        amount_cents: recurringPrice.amount_cents,
        currency: recurringPrice.currency,
        status: 'paid',
        payment_provider: 'hotmart',
        external_payment_id: `ht-pay-${generateId().slice(0, 8)}`,
        paid_at: ts,
        created_at: ts,
        updated_at: ts,
      };
      await localRepositories.payments.upsert(payment);
    }

    await localRepositories.subscriptions.upsert(nextSub);
    if (currentPlan) {
      await syncOrgPlan(organizationId, currentPlan.id);
      lockChanges = await reconcileOrgContactLocks(
        organizationId,
        allEntitlements.filter((e) => e.plan_id === currentPlan.id),
      );
    }
  } else if (eventType === 'PURCHASE_DELAYED') {
    nextSub = {
      ...nextSub,
      status: 'past_due',
      payment_provider: 'hotmart',
    };
    await localRepositories.subscriptions.upsert(nextSub);
  } else if (eventType === 'PURCHASE_CANCELED') {
    nextSub = {
      ...nextSub,
      status: 'canceled',
      cancel_at_period_end: true,
      canceled_at: ts,
      payment_provider: 'hotmart',
    };
    await localRepositories.subscriptions.upsert(nextSub);
  } else if (eventType === 'PURCHASE_REFUNDED') {
    const payments = await localRepositories.payments.listByOrganization(organizationId);
    const latestPaid = payments
      .filter((p) => p.subscription_id === subscription.id && p.status === 'paid')
      .sort((a, b) => (b.paid_at ?? b.created_at).localeCompare(a.paid_at ?? a.created_at))[0];

    if (latestPaid) {
      await localRepositories.payments.upsert({
        ...latestPaid,
        status: 'refunded',
        updated_at: ts,
      });
    }

    if (freePlan) {
      nextSub = {
        ...nextSub,
        plan_id: freePlan.id,
        status: 'canceled',
        offer_id: null,
        current_period_end: null,
        cancel_at_period_end: false,
        canceled_at: ts,
      };
      await Promise.all([
        localRepositories.subscriptions.upsert(nextSub),
        syncOrgPlan(organizationId, freePlan.id),
      ]);
      lockChanges = await reconcileOrgContactLocks(
        organizationId,
        allEntitlements.filter((e) => e.plan_id === freePlan.id),
      );
    } else {
      await localRepositories.subscriptions.upsert(nextSub);
    }
  }

  const webhookEvent: WebhookEvent = {
    id: generateId(),
    provider: 'hotmart',
    external_event_id: eventId,
    event_type: eventType,
    payload: {
      organization_id: organizationId,
      subscription_id: nextSub.id,
      external_subscription_id: nextSub.external_subscription_id,
      plan_id: nextSub.plan_id,
      resulting_status: nextSub.status,
      simulated: true,
    },
    status: 'processed',
    received_at: ts,
    processed_at: ts,
  };

  await localRepositories.webhookEvents.upsert(webhookEvent);

  return {
    ok: true,
    duplicate: false,
    webhookEvent,
    subscription: nextSub,
    lockChanges,
  };
}
