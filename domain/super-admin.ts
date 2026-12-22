import type {
  AuditLog,
  Organization,
  Payment,
  Plan,
  PlanCode,
  PlanOffer,
  PlanPrice,
  Subscription,
} from '@/types/database';

export interface SaasMetricsSummary {
  mrrCents: number;
  arrCents: number;
  totalOrgs: number;
  activeOrgs: number;
  suspendedOrgs: number;
  paidOrgs: number;
  freeOrgs: number;
  pastDueSubs: number;
  newSignups30d: number;
  renewals30d: number;
  churned30d: number;
  churnRatePercent: number;
  freeToPaidPercent: number;
  totalCollected30dCents: number;
  planDistribution: Array<{ code: PlanCode; name: string; orgs: number; mrrCents: number }>;
  monthlyRevenueSeries: Array<{ month: string; label: string; revenueUsd: number; paymentsCount: number }>;
}

function monthKeyUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(key: string, locale: 'es' | 'en'): string {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  const d = new Date(Date.UTC(y, m - 1, 15));
  return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  }).format(d);
}

export function resolveSubscriptionMonthlyCents(
  sub: Subscription,
  plan: Plan | undefined,
  planPrices: PlanPrice[],
  planOffers: PlanOffer[],
): number {
  if (!plan || plan.code === 'free') return 0;
  if (sub.status !== 'active' && sub.status !== 'past_due') return 0;

  if (sub.offer_id) {
    const offer = planOffers.find((o) => o.id === sub.offer_id);
    if (offer && offer.duration_months > 0) {
      return Math.round(offer.offer_amount_cents / offer.duration_months);
    }
  }

  const price = planPrices.find(
    (p) => p.plan_id === plan.id && p.billing_interval === sub.billing_interval && p.is_active,
  );
  if (!price) return 0;
  return sub.billing_interval === 'year'
    ? Math.round(price.amount_cents / 12)
    : price.amount_cents;
}

export function computeSaasMetrics(params: {
  organizations: Organization[];
  subscriptions: Subscription[];
  payments: Payment[];
  plans: Plan[];
  planPrices: PlanPrice[];
  planOffers: PlanOffer[];
  locale: 'es' | 'en';
}): SaasMetricsSummary {
  const { organizations, subscriptions, payments, plans, planPrices, planOffers, locale } = params;
  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const cutoffIso = new Date(now - thirtyDaysMs).toISOString();

  const planById = new Map<string, Plan>(plans.map((p) => [p.id, p]));
  const latestSubByOrg = new Map<string, Subscription>();

  for (const sub of subscriptions) {
    const existing = latestSubByOrg.get(sub.organization_id);
    if (!existing || sub.updated_at.localeCompare(existing.updated_at) > 0) {
      latestSubByOrg.set(sub.organization_id, sub);
    }
  }

  let mrrCents = 0;
  let activeOrgs = 0;
  let suspendedOrgs = 0;
  let paidOrgs = 0;
  let freeOrgs = 0;
  let pastDueSubs = 0;
  let newSignups30d = 0;
  let churned30d = 0;

  const distMap = new Map<PlanCode, { code: PlanCode; name: string; orgs: number; mrrCents: number }>();
  for (const plan of plans) {
    distMap.set(plan.code, { code: plan.code, name: plan.name, orgs: 0, mrrCents: 0 });
  }

  for (const org of organizations) {
    if (org.status === 'active') activeOrgs += 1;
    else suspendedOrgs += 1;

    if (org.created_at >= cutoffIso) newSignups30d += 1;

    const sub = latestSubByOrg.get(org.id);
    const plan = planById.get(org.plan_id);
    const code: PlanCode = plan?.code ?? 'free';

    if (code === 'free') freeOrgs += 1;
    else paidOrgs += 1;

    if (sub?.status === 'past_due') pastDueSubs += 1;
    if (
      sub &&
      (sub.status === 'canceled' || sub.status === 'expired') &&
      sub.canceled_at &&
      sub.canceled_at >= cutoffIso
    ) {
      churned30d += 1;
    }

    const orgMrr =
      org.status === 'active' && sub
        ? resolveSubscriptionMonthlyCents(sub, plan, planPrices, planOffers)
        : 0;
    mrrCents += orgMrr;

    const bucket = distMap.get(code);
    if (bucket) {
      bucket.orgs += 1;
      bucket.mrrCents += orgMrr;
    }
  }

  const paidPayments = payments.filter((p) => p.status === 'paid');
  const totalCollected30dCents = paidPayments
    .filter((p) => (p.paid_at ?? p.created_at) >= cutoffIso)
    .reduce((acc, p) => acc + p.amount_cents, 0);

  // Count renewals in 30d: subscriptions with >= 2 paid payments where latest is within 30d
  const paymentsBySub = new Map<string, Payment[]>();
  for (const p of paidPayments) {
    const arr = paymentsBySub.get(p.subscription_id) ?? [];
    arr.push(p);
    paymentsBySub.set(p.subscription_id, arr);
  }
  let renewals30d = 0;
  for (const list of paymentsBySub.values()) {
    if (list.length >= 2) {
      renewals30d += list.filter((p) => (p.paid_at ?? p.created_at) >= cutoffIso).length;
    }
  }

  const totalOrgs = organizations.length;
  const freeToPaidPercent = totalOrgs > 0 ? Math.round((paidOrgs / totalOrgs) * 1000) / 10 : 0;
  const churnBase = paidOrgs + churned30d;
  const churnRatePercent =
    churnBase > 0 ? Math.round((churned30d / churnBase) * 1000) / 10 : 0;

  // Build 6-month UTC SaaS revenue series
  const months: string[] = [];
  const baseDate = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() - i, 15));
    months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }

  const revByMonth = new Map<string, { cents: number; count: number }>();
  for (const k of months) revByMonth.set(k, { cents: 0, count: 0 });
  for (const p of paidPayments) {
    const key = monthKeyUtc(p.paid_at ?? p.created_at);
    const entry = revByMonth.get(key);
    if (entry) {
      entry.cents += p.amount_cents;
      entry.count += 1;
    }
  }

  const monthlyRevenueSeries = months.map((key) => {
    const entry = revByMonth.get(key) ?? { cents: 0, count: 0 };
    return {
      month: key,
      label: formatMonthLabel(key, locale),
      revenueUsd: Math.round(entry.cents) / 100,
      paymentsCount: entry.count,
    };
  });

  return {
    mrrCents,
    arrCents: mrrCents * 12,
    totalOrgs,
    activeOrgs,
    suspendedOrgs,
    paidOrgs,
    freeOrgs,
    pastDueSubs,
    newSignups30d,
    renewals30d,
    churned30d,
    churnRatePercent,
    freeToPaidPercent,
    totalCollected30dCents,
    planDistribution: Array.from(distMap.values()),
    monthlyRevenueSeries,
  };
}

function escapeCsvCell(value: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(value);
  const safe = needsFormulaGuard ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildAuditLogCsv(logs: AuditLog[]): string {
  const headers = [
    'created_at',
    'action',
    'entity_type',
    'entity_id',
    'organization_id',
    'actor_user_id',
    'reason',
  ];
  const rows = logs.map((log) => {
    const reason =
      typeof log.after?.reason === 'string'
        ? log.after.reason
        : typeof log.before?.reason === 'string'
          ? log.before.reason
          : '';
    return [
      log.created_at,
      log.action,
      log.entity_type,
      log.entity_id ?? '',
      log.organization_id ?? '',
      log.actor_user_id ?? '',
      reason,
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function formatUtcDateTime(iso: string | null | undefined, locale: 'es' | 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(d);
}
