import type {
  Contact,
  Payment,
  Plan,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  Subscription,
} from '@/types/database';
import { evaluateNumericLimit } from './entitlements';

export type BillingInterval = 'month' | 'year';

export type SimulatedHotmartEventType =
  | 'PURCHASE_APPROVED'
  | 'SUBSCRIPTION_RENEWED'
  | 'PURCHASE_DELAYED'
  | 'PURCHASE_CANCELED'
  | 'PURCHASE_REFUNDED';

export const HOTMART_WEBHOOK_EVENTS: SimulatedHotmartEventType[] = [
  'PURCHASE_APPROVED',
  'SUBSCRIPTION_RENEWED',
  'PURCHASE_DELAYED',
  'PURCHASE_CANCELED',
  'PURCHASE_REFUNDED',
];

export interface CheckoutAmountResult {
  amountCents: number;
  currency: string;
  appliedOffer: PlanOffer | null;
  recurringPrice: PlanPrice | null;
  durationMonths: number;
}

export function isOfferEligibleForCheckout(
  offer: PlanOffer | undefined | null,
  interval: BillingInterval,
  hasAffiliateReferral: boolean,
): offer is PlanOffer {
  if (!offer || !offer.is_active) return false;
  if (interval !== 'month') return false;
  if (offer.own_sales_only && hasAffiliateReferral) return false;
  return true;
}

export function computeEffectiveCheckoutAmount(params: {
  planId: string;
  billingInterval: BillingInterval;
  planPrices: PlanPrice[];
  planOffers: PlanOffer[];
  useActivationOffer: boolean;
  hasAffiliateReferral?: boolean;
}): CheckoutAmountResult {
  const {
    planId,
    billingInterval,
    planPrices,
    planOffers,
    useActivationOffer,
    hasAffiliateReferral = false,
  } = params;

  const recurringPrice =
    planPrices.find(
      (p) => p.plan_id === planId && p.billing_interval === billingInterval && p.is_active,
    ) ?? null;

  const candidateOffer = planOffers.find((o) => o.plan_id === planId && o.is_active) ?? null;
  const canApplyOffer =
    useActivationOffer &&
    isOfferEligibleForCheckout(candidateOffer, billingInterval, hasAffiliateReferral);

  if (canApplyOffer && candidateOffer) {
    const thenPrice =
      planPrices.find((p) => p.id === candidateOffer.then_price_id) ?? recurringPrice;
    return {
      amountCents: candidateOffer.offer_amount_cents,
      currency: thenPrice?.currency ?? 'USD',
      appliedOffer: candidateOffer,
      recurringPrice: thenPrice,
      durationMonths: candidateOffer.duration_months,
    };
  }

  return {
    amountCents: recurringPrice?.amount_cents ?? 0,
    currency: recurringPrice?.currency ?? 'USD',
    appliedOffer: null,
    recurringPrice,
    durationMonths: billingInterval === 'year' ? 12 : 1,
  };
}

export function addMonthsUtc(baseIso: string, months: number): string {
  const date = new Date(baseIso);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + months);
    return fallback.toISOString();
  }
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString();
}

export function computePlanChangeDirection(
  currentPlan: Plan | null | undefined,
  targetPlan: Plan,
): 'upgrade' | 'downgrade' | 'same' {
  if (!currentPlan) return targetPlan.code === 'free' ? 'same' : 'upgrade';
  if (currentPlan.id === targetPlan.id) return 'same';
  return targetPlan.sort_order > currentPlan.sort_order ? 'upgrade' : 'downgrade';
}

export interface ContactsLockImpact {
  total: number;
  currentlyLocked: number;
  targetLimit: number | null;
  isUnlimited: boolean;
  willUnlock: number;
  willLock: number;
}

export function estimateContactsImpact(
  contacts: Contact[],
  targetEntitlements: PlanEntitlement[],
): ContactsLockImpact {
  const total = contacts.length;
  const currentlyLocked = contacts.filter((c) => c.is_locked_by_plan).length;
  const evalLimit = evaluateNumericLimit(targetEntitlements, 'max_contacts', total);

  const shouldBeLockedCount =
    evalLimit.isUnlimited || evalLimit.limit === null
      ? 0
      : Math.max(0, total - evalLimit.limit);

  return {
    total,
    currentlyLocked,
    targetLimit: evalLimit.isUnlimited ? null : evalLimit.limit,
    isUnlimited: evalLimit.isUnlimited,
    willUnlock: Math.max(0, currentlyLocked - shouldBeLockedCount),
    willLock: Math.max(0, shouldBeLockedCount - currentlyLocked),
  };
}

export function formatShortUtcDate(iso: string | null | undefined, locale: 'es' | 'en'): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function buildSimulatedReceiptText(params: {
  payment: Payment;
  subscription: Subscription | null;
  planName: string;
  organizationName: string;
}): string {
  const { payment, subscription, planName, organizationName } = params;
  const amount = (payment.amount_cents / 100).toFixed(2);
  return [
    'Scale Sales Pro — Simulated SaaS Subscription Receipt (Phase A)',
    '----------------------------------------------------------------',
    `Organization: ${organizationName}`,
    `Plan: ${planName}`,
    `Provider: ${payment.payment_provider.toUpperCase()}`,
    `External Payment ID: ${payment.external_payment_id}`,
    `Subscription ID: ${subscription?.external_subscription_id ?? payment.subscription_id}`,
    `Status: ${payment.status.toUpperCase()}`,
    `Amount: ${payment.currency} ${amount}`,
    `Paid At (UTC): ${payment.paid_at ?? payment.created_at}`,
    '----------------------------------------------------------------',
    'NOTE: Phase A prototype receipt. Real billing & fiscal invoices',
    'will be issued through Hotmart in Phase B.',
  ].join('\n');
}
