'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  Download,
  Minus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Webhook,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatCurrencyCents, formatMessage } from '@/i18n';
import { evaluateNumericLimit } from '@/domain/entitlements';
import {
  buildSimulatedReceiptText,
  computeEffectiveCheckoutAmount,
  computePlanChangeDirection,
  estimateContactsImpact,
  formatShortUtcDate,
  HOTMART_WEBHOOK_EVENTS,
  isOfferEligibleForCheckout,
  type BillingInterval,
  type SimulatedHotmartEventType,
} from '@/domain/billing';
import {
  loadBillingDataset,
  simulateHotmartCheckout,
  simulateHotmartWebhookEvent,
  switchToFreePlan,
  type BillingDataset,
} from '@/services/billing';
import type { EntitlementKey, Plan } from '@/types/database';
import { cn } from '@/lib/utils';

const NUMERIC_LIMIT_KEYS: EntitlementKey[] = [
  'max_funnels',
  'max_contacts',
  'max_pages',
  'max_forms',
  'max_custom_domains',
  'max_users',
];

const FEATURE_KEYS: EntitlementKey[] = [
  'can_remove_card_badge',
  'advanced_forms',
  'crm_kanban',
  'crm_notes_activities_tags',
  'crm_opportunities_sales',
  'crm_payments',
  'crm_customer_journey',
  'crm_multiple_pipelines',
  'crm_custom_fields',
  'crm_assignment',
  'crm_saved_views',
  'crm_reports',
];

function triggerTextDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BillingPanel({
  usedByKey,
  onDataChanged,
}: {
  usedByKey: Partial<Record<EntitlementKey, number>>;
  onDataChanged: () => Promise<void>;
}) {
  const {
    session,
    locale,
    t,
    plans,
    planPrices,
    planOffers,
    activePlan,
    activeEntitlements,
    allEntitlements,
    refreshSession,
    pushToast,
  } = useApp();

  const organizationId = session?.organization.id ?? '';
  const organizationName = session?.organization.name ?? '';

  const [dataset, setDataset] = useState<BillingDataset>({
    subscription: null,
    payments: [],
    webhookEvents: [],
    contacts: [],
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [billingInterval, setBillingInterval] = useState<BillingInterval>('month');

  // Checkout modal state (paid plans)
  const [checkoutPlan, setCheckoutPlan] = useState<Plan | null>(null);
  const [checkoutInterval, setCheckoutInterval] = useState<BillingInterval>('month');
  const [useOffer, setUseOffer] = useState(false);

  // Downgrade confirmation modal (free plan or lower tier)
  const [pendingFreeDowngrade, setPendingFreeDowngrade] = useState(false);

  // Webhook simulator state
  const [selectedEvent, setSelectedEvent] =
    useState<SimulatedHotmartEventType>('SUBSCRIPTION_RENEWED');
  const [customEventId, setCustomEventId] = useState('');

  const reloadBilling = useCallback(async () => {
    if (!organizationId) return;
    try {
      const next = await loadBillingDataset(organizationId);
      setDataset(next);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId) return;
    let active = true;
    void loadBillingDataset(organizationId).then((next) => {
      if (!active) return;
      setDataset(next);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const activeOffer = useMemo(() => {
    const offerId = dataset.subscription?.offer_id;
    if (!offerId) return null;
    return planOffers.find((o) => o.id === offerId) ?? null;
  }, [dataset.subscription?.offer_id, planOffers]);

  const hasAffiliate = Boolean(dataset.subscription?.referred_by_affiliate_id);

  const checkoutOfferCandidate = useMemo(() => {
    if (!checkoutPlan) return null;
    return planOffers.find((o) => o.plan_id === checkoutPlan.id && o.is_active) ?? null;
  }, [checkoutPlan, planOffers]);

  const checkoutOfferEligible = useMemo(
    () => isOfferEligibleForCheckout(checkoutOfferCandidate, checkoutInterval, hasAffiliate),
    [checkoutOfferCandidate, checkoutInterval, hasAffiliate],
  );

  const checkoutSummary = useMemo(() => {
    if (!checkoutPlan) return null;
    return computeEffectiveCheckoutAmount({
      planId: checkoutPlan.id,
      billingInterval: checkoutInterval,
      planPrices,
      planOffers,
      useActivationOffer: useOffer,
      hasAffiliateReferral: hasAffiliate,
    });
  }, [checkoutPlan, checkoutInterval, planPrices, planOffers, useOffer, hasAffiliate]);

  const checkoutContactsImpact = useMemo(() => {
    if (!checkoutPlan) return null;
    const targetEnts = allEntitlements.filter((e) => e.plan_id === checkoutPlan.id);
    return estimateContactsImpact(dataset.contacts, targetEnts);
  }, [checkoutPlan, allEntitlements, dataset.contacts]);

  const freePlan = useMemo(() => plans.find((p) => p.code === 'free') ?? null, [plans]);
  const freeContactsImpact = useMemo(() => {
    if (!freePlan) return null;
    const freeEnts = allEntitlements.filter((e) => e.plan_id === freePlan.id);
    return estimateContactsImpact(dataset.contacts, freeEnts);
  }, [freePlan, allEntitlements, dataset.contacts]);

  const lastWebhookEvent = dataset.webhookEvents[0] ?? null;

  const openCheckout = (plan: Plan, preferOffer: boolean) => {
    const interval: BillingInterval = preferOffer ? 'month' : billingInterval;
    setCheckoutPlan(plan);
    setCheckoutInterval(interval);
    setUseOffer(preferOffer);
  };

  const handleConfirmCheckout = async () => {
    if (!checkoutPlan || !organizationId) return;
    setBusy(true);
    try {
      const result = await simulateHotmartCheckout({
        organizationId,
        targetPlan: checkoutPlan,
        billingInterval: checkoutInterval,
        useActivationOffer: useOffer && checkoutOfferEligible,
        existingSubscription: dataset.subscription,
        planPrices,
        planOffers,
        allEntitlements,
      });

      setCheckoutPlan(null);
      await Promise.all([refreshSession(), onDataChanged(), reloadBilling()]);

      if (result.lockChanges > 0) {
        pushToast(
          formatMessage(t.billing.toasts.planActivatedWithUnlock, {
            plan: checkoutPlan.name,
            count: result.lockChanges,
          }),
          'success',
        );
      } else {
        pushToast(
          formatMessage(t.billing.toasts.planActivated, { plan: checkoutPlan.name }),
          'success',
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmFreeDowngrade = async () => {
    if (!organizationId) return;
    setBusy(true);
    try {
      await switchToFreePlan({
        organizationId,
        existingSubscription: dataset.subscription,
        allPlans: plans,
        allEntitlements,
      });
      setPendingFreeDowngrade(false);
      await Promise.all([refreshSession(), onDataChanged(), reloadBilling()]);
      pushToast(t.billing.toasts.switchedToFree, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateWebhook = async (
    eventType: SimulatedHotmartEventType,
    overrideEventId?: string,
  ) => {
    if (!organizationId || !dataset.subscription) {
      pushToast(t.billing.toasts.freeRequiredForWebhook, 'warning');
      return;
    }

    setBusy(true);
    try {
      const result = await simulateHotmartWebhookEvent({
        organizationId,
        eventType,
        subscription: dataset.subscription,
        allPlans: plans,
        planPrices,
        allEntitlements,
        externalEventId: overrideEventId ?? (customEventId.trim() || undefined),
      });

      if (result.duplicate) {
        pushToast(t.billing.toasts.webhookDuplicate, 'warning');
        return;
      }

      setCustomEventId('');
      await Promise.all([refreshSession(), onDataChanged(), reloadBilling()]);
      pushToast(
        formatMessage(t.billing.toasts.webhookProcessed, { event: eventType }),
        'success',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadReceipt = (paymentId: string) => {
    const payment = dataset.payments.find((p) => p.id === paymentId);
    if (!payment) return;
    const content = buildSimulatedReceiptText({
      payment,
      subscription: dataset.subscription,
      planName: activePlan?.name ?? 'FREE',
      organizationName,
    });
    triggerTextDownload(`ssp-receipt-${payment.external_payment_id}.txt`, content);
    pushToast(t.billing.toasts.receiptDownloaded, 'success');
  };

  const sub = dataset.subscription;
  const subStatusTone =
    sub?.status === 'active'
      ? 'bg-success/12 text-success'
      : sub?.status === 'past_due'
        ? 'bg-warning/15 warning-readable'
        : sub?.status === 'canceled' || sub?.status === 'expired'
          ? 'bg-danger/12 text-danger'
          : 'bg-surface-inset text-text-secondary';

  return (
    <div className="flex flex-col gap-6">
      {/* Active subscription summary */}
      <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-semibold text-text-primary">
              {t.billing.activeSubHeading}
            </h2>
            <p className="text-[14px] text-text-secondary">{t.billing.activeSubDesc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activePlan && (
              <span
                className={cn(
                  'inline-flex items-center rounded-[var(--radius-pill)] px-3 py-1 text-[12px] font-semibold',
                  activePlan.code === 'pro'
                    ? 'bg-accent text-text-inverse'
                    : activePlan.code === 'starter'
                      ? 'border border-border-strong text-text-primary'
                      : 'bg-surface-inset text-text-secondary',
                )}
              >
                {activePlan.name}
              </span>
            )}
            {sub && (
              <span
                className={cn(
                  'inline-flex items-center rounded-[var(--radius-pill)] px-2.5 py-1 text-[12px] font-semibold',
                  subStatusTone,
                )}
              >
                {t.billing.statuses[sub.status]}
              </span>
            )}
            {activeOffer && (
              <span className="inline-flex items-center gap-1 rounded-[var(--radius-pill)] bg-surface-panel border border-border-subtle px-2.5 py-1 text-[12px] font-medium text-text-primary">
                <Sparkles className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.75} />
                {formatMessage(t.billing.offerActiveBadge, { code: activeOffer.code })}
              </span>
            )}
            {sub?.cancel_at_period_end && (
              <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-warning/15 warning-readable px-2.5 py-1 text-[12px] font-medium">
                {t.billing.cancelAtPeriodEndBadge}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-[var(--radius-card)] bg-surface-panel p-3.5 flex flex-col gap-1">
            <span className="text-[12px] text-text-muted">{t.billing.providerLabel}</span>
            <span className="text-[14px] font-semibold text-text-primary">
              {sub ? t.billing.providers[sub.payment_provider] : '—'}
            </span>
          </div>
          <div className="rounded-[var(--radius-card)] bg-surface-panel p-3.5 flex flex-col gap-1">
            <span className="text-[12px] text-text-muted">{t.billing.intervalLabel}</span>
            <span className="text-[14px] font-semibold text-text-primary">
              {sub?.billing_interval === 'year'
                ? t.billing.intervalYear
                : t.billing.intervalMonth}
            </span>
          </div>
          <div className="rounded-[var(--radius-card)] bg-surface-panel p-3.5 flex flex-col gap-1">
            <span className="text-[12px] text-text-muted">{t.billing.periodLabel}</span>
            <span className="text-[13px] font-semibold text-text-primary tabular-nums">
              {sub
                ? sub.current_period_end
                  ? `${formatShortUtcDate(sub.current_period_start, locale)} — ${formatShortUtcDate(sub.current_period_end, locale)}`
                  : t.billing.noPeriodEnd
                : '—'}
            </span>
          </div>
          <div className="rounded-[var(--radius-card)] bg-surface-panel p-3.5 flex flex-col gap-1">
            <span className="text-[12px] text-text-muted">{t.billing.externalSubIdLabel}</span>
            <span className="text-[13px] font-mono text-text-primary truncate">
              {sub?.external_subscription_id ?? '—'}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-[var(--radius-control)] bg-surface-panel border border-border-subtle px-3.5 py-2.5 text-[12px] text-text-secondary">
          <ShieldCheck className="h-4 w-4 text-text-muted shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>{t.billing.phaseANote}</span>
        </div>
      </div>

      {/* Active limits usage */}
      <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-[18px] font-semibold text-text-primary">
            {t.settings.plan.title}
          </h2>
          <p className="text-[14px] text-text-secondary">{t.settings.plan.description}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {NUMERIC_LIMIT_KEYS.map((key) => {
            const evaluation = evaluateNumericLimit(
              activeEntitlements,
              key,
              usedByKey[key] ?? 0,
            );
            const barClass =
              evaluation.status === 'reached'
                ? 'bg-danger'
                : evaluation.status === 'warning'
                  ? 'bg-warning'
                  : 'bg-accent';

            return (
              <div
                key={key}
                className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-text-secondary">
                    {t.settings.plan.keys[key]}
                  </span>
                  <span className="text-[13px] font-semibold text-text-primary tabular-nums">
                    {evaluation.isUnlimited
                      ? `${evaluation.used} / ${t.common.unlimited}`
                      : `${evaluation.used} / ${evaluation.limit}`}
                  </span>
                </div>
                {!evaluation.isUnlimited && (
                  <div className="h-1.5 w-full rounded-full bg-surface-inset overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all duration-300', barClass)}
                      style={{ width: `${evaluation.percent}%` }}
                    />
                  </div>
                )}
                {evaluation.status === 'warning' && (
                  <span className="text-[12px] font-medium warning-readable">
                    {formatMessage(t.entitlements.warning80, { percent: evaluation.percent })}
                  </span>
                )}
                {evaluation.status === 'reached' && (
                  <span className="text-[12px] font-medium text-danger">
                    {t.entitlements.warning100}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-[13px] text-text-secondary">{t.settings.plan.appointmentsNoLimit}</p>
      </div>

      {/* Billing interval toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel p-1 gap-1">
          <button
            type="button"
            onClick={() => setBillingInterval('month')}
            className={cn(
              'px-3.5 py-1.5 text-[13px] font-semibold rounded-[var(--radius-control)] transition-colors cursor-pointer whitespace-nowrap',
              billingInterval === 'month'
                ? 'bg-surface-card text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            {t.billing.intervalMonth}
          </button>
          <button
            type="button"
            onClick={() => setBillingInterval('year')}
            className={cn(
              'px-3.5 py-1.5 text-[13px] font-semibold rounded-[var(--radius-control)] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2',
              billingInterval === 'year'
                ? 'bg-surface-card text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            {t.billing.intervalYear}
            <span className="text-[11px] font-semibold text-success">
              {t.billing.intervalSaveBadge}
            </span>
          </button>
        </div>
        <p className="text-[12px] text-text-muted">{t.settings.plan.billingNote}</p>
      </div>

      {/* 3-plan matrix from DB with interactive actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {plans.map((plan) => {
          const isCurrent = activePlan?.id === plan.id;
          const selectedPrice = planPrices.find(
            (p) => p.plan_id === plan.id && p.billing_interval === billingInterval && p.is_active,
          );
          const monthlyPrice = planPrices.find(
            (p) => p.plan_id === plan.id && p.billing_interval === 'month' && p.is_active,
          );
          const annualPrice = planPrices.find(
            (p) => p.plan_id === plan.id && p.billing_interval === 'year' && p.is_active,
          );
          const offer = planOffers.find((o) => o.plan_id === plan.id && o.is_active);
          const ents = allEntitlements.filter((e) => e.plan_id === plan.id);
          const direction = computePlanChangeDirection(activePlan, plan);
          const offerEligibleHere = isOfferEligibleForCheckout(
            offer,
            billingInterval,
            hasAffiliate,
          );

          return (
            <div
              key={plan.id}
              className={cn(
                'rounded-[var(--radius-panel)] p-6 flex flex-col gap-5',
                plan.code === 'pro' ? 'surface-card ring-1 ring-accent' : 'surface-card',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-1">
                  <h3 className="text-[18px] font-semibold text-text-primary">{plan.name}</h3>
                  <p className="text-[24px] font-semibold text-text-primary tabular-nums">
                    {selectedPrice
                      ? formatCurrencyCents(
                          selectedPrice.amount_cents,
                          selectedPrice.currency,
                          locale,
                        )
                      : t.settings.plan.freePrice}
                  </p>
                  {selectedPrice && (
                    <p className="text-[12px] text-text-secondary tabular-nums">
                      {billingInterval === 'month'
                        ? annualPrice
                          ? `${formatCurrencyCents(annualPrice.amount_cents, annualPrice.currency, locale)} / ${locale === 'es' ? 'año' : 'yr'}`
                          : ''
                        : monthlyPrice
                          ? `${formatCurrencyCents(monthlyPrice.amount_cents, monthlyPrice.currency, locale)} / ${locale === 'es' ? 'mes' : 'mo'}`
                          : ''}
                    </p>
                  )}
                </div>
                {isCurrent && (
                  <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[12px] font-semibold text-text-primary whitespace-nowrap shrink-0">
                    {t.settings.plan.currentBadge}
                  </span>
                )}
              </div>

              {offer && (
                <p className="text-[12px] text-text-secondary bg-surface-panel rounded-[var(--radius-control)] px-3 py-2 leading-relaxed">
                  {t.settings.plan.activationOffer}
                </p>
              )}

              {/* Plan action buttons */}
              <div className="flex flex-col gap-2">
                {isCurrent ? (
                  <Button variant="secondary" disabled className="w-full justify-center">
                    {t.billing.actions.currentPlan}
                  </Button>
                ) : plan.code === 'free' ? (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setPendingFreeDowngrade(true)}
                    className="w-full justify-center"
                  >
                    {t.billing.actions.switchToFree}
                  </Button>
                ) : (
                  <>
                    {offerEligibleHere && direction === 'upgrade' && (
                      <Button
                        variant="primary"
                        disabled={busy}
                        onClick={() => openCheckout(plan, true)}
                        className="w-full justify-center"
                      >
                        <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                        {t.billing.actions.activateStarterOffer}
                      </Button>
                    )}
                    <Button
                      variant={
                        offerEligibleHere && direction === 'upgrade' ? 'secondary' : 'primary'
                      }
                      disabled={busy}
                      onClick={() => openCheckout(plan, false)}
                      className="w-full justify-center"
                    >
                      <CreditCard className="h-4 w-4" strokeWidth={1.75} />
                      {formatMessage(
                        direction === 'downgrade'
                          ? t.billing.actions.downgradeTo
                          : t.billing.actions.upgradeTo,
                        { plan: plan.name },
                      )}
                    </Button>
                  </>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-border-subtle">
                <span className="text-[12px] font-semibold text-text-secondary">
                  {t.settings.plan.limitsHeading}
                </span>
                {NUMERIC_LIMIT_KEYS.map((key) => {
                  const e = ents.find((item) => item.key === key);
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between text-[13px] gap-2"
                    >
                      <span className="text-text-secondary">{t.settings.plan.keys[key]}</span>
                      <span className="font-semibold text-text-primary tabular-nums">
                        {e?.is_unlimited ? t.common.unlimited : (e?.value_int ?? 0)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-border-subtle">
                <span className="text-[12px] font-semibold text-text-secondary">
                  {t.settings.plan.featuresHeading}
                </span>
                {FEATURE_KEYS.map((key) => {
                  const enabled = Boolean(ents.find((item) => item.key === key)?.value_bool);
                  return (
                    <div key={key} className="flex items-center gap-2 text-[13px]">
                      {enabled ? (
                        <Check className="h-3.5 w-3.5 text-success shrink-0" strokeWidth={2} />
                      ) : (
                        <Minus
                          className="h-3.5 w-3.5 text-text-disabled shrink-0"
                          strokeWidth={1.75}
                        />
                      )}
                      <span className={enabled ? 'text-text-primary' : 'text-text-muted'}>
                        {t.settings.plan.keys[key]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* SaaS Subscription payment history */}
      <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[18px] font-semibold text-text-primary">
            {t.billing.paymentsHeading}
          </h2>
          <p className="text-[13px] text-text-secondary">{t.billing.paymentsDesc}</p>
        </div>

        {loading ? (
          <div className="h-20 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
        ) : dataset.payments.length === 0 ? (
          <p className="text-[13px] text-text-muted bg-surface-panel rounded-[var(--radius-card)] px-4 py-6 text-center">
            {t.billing.paymentsEmpty}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-text-muted">
                  <th className="py-2.5 pr-4 font-semibold">{t.billing.paymentColumns.date}</th>
                  <th className="py-2.5 px-4 font-semibold">{t.billing.paymentColumns.amount}</th>
                  <th className="py-2.5 px-4 font-semibold">{t.billing.paymentColumns.status}</th>
                  <th className="py-2.5 px-4 font-semibold">{t.billing.paymentColumns.provider}</th>
                  <th className="py-2.5 px-4 font-semibold">
                    {t.billing.paymentColumns.externalId}
                  </th>
                  <th className="py-2.5 pl-4 font-semibold text-right">
                    {t.billing.paymentColumns.receipt}
                  </th>
                </tr>
              </thead>
              <tbody>
                {dataset.payments.map((payment) => {
                  const statusTone =
                    payment.status === 'paid'
                      ? 'text-success'
                      : payment.status === 'refunded'
                        ? 'warning-readable'
                        : 'text-danger';
                  return (
                    <tr
                      key={payment.id}
                      className="border-b border-border-subtle last:border-b-0"
                    >
                      <td className="py-3 pr-4 text-text-secondary tabular-nums whitespace-nowrap">
                        {formatShortUtcDate(payment.paid_at ?? payment.created_at, locale)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-text-primary tabular-nums whitespace-nowrap">
                        {formatCurrencyCents(payment.amount_cents, payment.currency, locale)}
                      </td>
                      <td className={cn('py-3 px-4 font-semibold whitespace-nowrap', statusTone)}>
                        {t.billing.paymentStatuses[payment.status]}
                      </td>
                      <td className="py-3 px-4 text-text-secondary whitespace-nowrap">
                        {t.billing.providers[payment.payment_provider]}
                      </td>
                      <td className="py-3 px-4 font-mono text-[12px] text-text-secondary whitespace-nowrap">
                        {payment.external_payment_id}
                      </td>
                      <td className="py-3 pl-4 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDownloadReceipt(payment.id)}
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {t.billing.actions.downloadReceipt}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Hotmart webhook simulator & webhook_events log */}
      <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Webhook className="h-4.5 w-4.5 text-text-secondary" strokeWidth={1.75} />
            <h2 className="text-[18px] font-semibold text-text-primary">
              {t.billing.webhooksHeading}
            </h2>
          </div>
          <p className="text-[13px] text-text-secondary">{t.billing.webhooksDesc}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <Field label={t.billing.webhookColumns.eventType} htmlFor="billing-webhook-event">
            <SelectInput
              id="billing-webhook-event"
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value as SimulatedHotmartEventType)}
            >
              {HOTMART_WEBHOOK_EVENTS.map((ev) => (
                <option key={ev} value={ev}>
                  {t.billing.webhookEventsLabel[ev]}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label={t.billing.webhookEventIdLabel} htmlFor="billing-webhook-id">
            <TextInput
              id="billing-webhook-id"
              value={customEventId}
              placeholder={t.billing.webhookEventIdPlaceholder}
              onChange={(e) => setCustomEventId(e.target.value)}
            />
          </Field>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            loading={busy}
            disabled={!dataset.subscription}
            onClick={() => void handleSimulateWebhook(selectedEvent)}
          >
            <Webhook className="h-4 w-4" strokeWidth={1.75} />
            {t.billing.actions.simulateEvent}
          </Button>

          {lastWebhookEvent && (
            <Button
              variant="secondary"
              disabled={busy || !dataset.subscription}
              onClick={() =>
                void handleSimulateWebhook(
                  (HOTMART_WEBHOOK_EVENTS.includes(
                    lastWebhookEvent.event_type as SimulatedHotmartEventType,
                  )
                    ? lastWebhookEvent.event_type
                    : selectedEvent) as SimulatedHotmartEventType,
                  lastWebhookEvent.external_event_id,
                )
              }
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
              {t.billing.actions.replayLastEvent}
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2 pt-2 border-t border-border-subtle">
          <h3 className="text-[13px] font-semibold text-text-primary">
            {t.billing.webhookLogHeading}
          </h3>
          {dataset.webhookEvents.length === 0 ? (
            <p className="text-[13px] text-text-muted bg-surface-panel rounded-[var(--radius-card)] px-4 py-5 text-center">
              {t.billing.webhookLogEmpty}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border-subtle text-text-muted">
                    <th className="py-2 pr-4 font-semibold">
                      {t.billing.webhookColumns.receivedAt}
                    </th>
                    <th className="py-2 px-4 font-semibold">
                      {t.billing.webhookColumns.eventType}
                    </th>
                    <th className="py-2 px-4 font-semibold">
                      {t.billing.webhookColumns.externalId}
                    </th>
                    <th className="py-2 pl-4 font-semibold text-right">
                      {t.billing.webhookColumns.status}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.webhookEvents.slice(0, 12).map((ev) => (
                    <tr
                      key={ev.id}
                      className="border-b border-border-subtle last:border-b-0"
                    >
                      <td className="py-2.5 pr-4 text-text-secondary tabular-nums whitespace-nowrap">
                        {formatShortUtcDate(ev.received_at, locale)}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[12px] text-text-primary whitespace-nowrap">
                        {ev.event_type}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[12px] text-text-secondary whitespace-nowrap">
                        {ev.external_event_id}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-semibold text-success whitespace-nowrap">
                        {t.billing.webhookStatuses[ev.status]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <p className="text-[13px] text-text-muted">{t.billing.nextBlockNote}</p>

      {/* Simulated Hotmart Checkout Modal */}
      {checkoutPlan && checkoutSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.billing.checkout.title}
        >
          <div className="surface-elevated-panel rounded-[var(--radius-panel)] w-full max-w-lg p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h3 className="text-[18px] font-semibold text-text-primary">
                  {t.billing.checkout.title}
                </h3>
                <p className="text-[13px] text-text-secondary">{t.billing.checkout.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="text-text-muted hover:text-text-primary p-1 rounded-[var(--radius-control)] cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="h-4.5 w-4.5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-text-secondary">{t.billing.checkout.planLabel}</span>
                <span className="font-semibold text-text-primary">{checkoutPlan.name}</span>
              </div>

              <div className="flex items-center justify-between text-[13px]">
                <span className="text-text-secondary">{t.billing.checkout.intervalLabel}</span>
                <select
                  value={checkoutInterval}
                  onChange={(e) => {
                    const next = e.target.value as BillingInterval;
                    setCheckoutInterval(next);
                    if (next === 'year') setUseOffer(false);
                  }}
                  className="bg-surface-card border border-border-subtle rounded-[var(--radius-control)] px-2.5 py-1 text-[13px] font-medium text-text-primary"
                >
                  <option value="month">{t.billing.intervalMonth}</option>
                  <option value="year">{t.billing.intervalYear}</option>
                </select>
              </div>

              {checkoutOfferCandidate && (
                <div className="pt-2 border-t border-border-subtle flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-text-secondary">
                    {t.billing.checkout.offerLabel}
                  </span>
                  {checkoutOfferEligible ? (
                    <label className="flex items-start gap-2.5 text-[13px] text-text-primary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useOffer}
                        onChange={(e) => setUseOffer(e.target.checked)}
                        className="mt-0.5 accent-[var(--color-accent)]"
                      />
                      <span>{t.billing.checkout.offerToggleLabel}</span>
                    </label>
                  ) : (
                    <p className="text-[12px] text-text-muted">
                      {hasAffiliate
                        ? t.billing.checkout.offerUnavailableAffiliate
                        : t.billing.checkout.offerUnavailableAnnual}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-border-subtle flex items-baseline justify-between">
                <span className="text-[13px] font-semibold text-text-primary">
                  {t.billing.checkout.totalTodayLabel}
                </span>
                <span className="text-[22px] font-semibold text-text-primary tabular-nums">
                  {formatCurrencyCents(
                    checkoutSummary.amountCents,
                    checkoutSummary.currency,
                    locale,
                  )}
                </span>
              </div>
              {checkoutSummary.recurringPrice && checkoutSummary.appliedOffer && (
                <p className="text-[12px] text-text-secondary text-right tabular-nums">
                  {formatMessage(t.billing.checkout.thenPriceLabel, {
                    price: formatCurrencyCents(
                      checkoutSummary.recurringPrice.amount_cents,
                      checkoutSummary.recurringPrice.currency,
                      locale,
                    ),
                    interval: t.billing.intervalMonth,
                  })}
                </p>
              )}
            </div>

            {checkoutContactsImpact && checkoutContactsImpact.willUnlock > 0 && (
              <div className="rounded-[var(--radius-control)] bg-success/10 text-success px-3.5 py-2.5 text-[12px] font-medium flex items-start gap-2">
                <Check className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
                <span>
                  {formatMessage(t.billing.checkout.contactsUnlockNotice, {
                    count: checkoutContactsImpact.willUnlock,
                  })}
                </span>
              </div>
            )}

            {checkoutContactsImpact && checkoutContactsImpact.willLock > 0 && (
              <div className="rounded-[var(--radius-control)] bg-warning/15 warning-readable px-3.5 py-2.5 text-[12px] font-medium flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>
                  {formatMessage(t.billing.checkout.contactsLockNotice, {
                    count: checkoutContactsImpact.willLock,
                  })}
                </span>
              </div>
            )}

            <p className="text-[12px] text-text-secondary">
              {t.billing.checkout.cardBadgeUpgradeNotice}
            </p>

            <div className="flex items-start gap-2 rounded-[var(--radius-control)] bg-surface-panel border border-border-subtle px-3 py-2.5 text-[12px] text-text-secondary">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-text-muted" strokeWidth={1.75} />
              <span>{t.billing.checkout.noCardWarning}</span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
              <Button variant="secondary" onClick={() => setCheckoutPlan(null)}>
                {t.common.cancel}
              </Button>
              <Button loading={busy} onClick={() => void handleConfirmCheckout()}>
                <CreditCard className="h-4 w-4" strokeWidth={1.75} />
                {t.billing.actions.confirmSimulatedCheckout}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Downgrade to FREE confirmation */}
      <ConfirmDialog
        open={pendingFreeDowngrade}
        destructive
        title={formatMessage(t.billing.downgrade.title, { plan: freePlan?.name ?? 'FREE' })}
        description={[
          formatMessage(t.billing.downgrade.description, { plan: freePlan?.name ?? 'FREE' }),
          freeContactsImpact && freeContactsImpact.willLock > 0
            ? formatMessage(t.billing.downgrade.contactsWillLock, {
                count: freeContactsImpact.willLock,
                limit: freeContactsImpact.targetLimit ?? 500,
              })
            : formatMessage(t.billing.downgrade.contactsNoLock, {
                total: dataset.contacts.length,
              }),
          t.billing.downgrade.freeBadgeNote,
        ].join(' ')}
        confirmLabel={t.billing.actions.confirmDowngrade}
        cancelLabel={t.common.cancel}
        onCancel={() => setPendingFreeDowngrade(false)}
        onConfirm={() => void handleConfirmFreeDowngrade()}
      />
    </div>
  );
}
