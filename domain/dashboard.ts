import type {
  Activity,
  Appointment,
  AppointmentType,
  Attribution,
  CardLink,
  Contact,
  ContactEvent,
  Form,
  FormSubmission,
  Funnel,
  FunnelPage,
  Opportunity,
  PlanEntitlement,
  Sale,
  SalePayment,
  TrackingEvent,
  TrackingSession,
  VirtualCard,
  Visitor,
} from '@/types/database';
import { evaluateNumericLimit, type LimitEvaluation } from './entitlements';

export type DashboardPeriod = '7d' | '30d' | '90d';

export interface DashboardDataset {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  forms: Form[];
  formSubmissions: FormSubmission[];
  virtualCards: VirtualCard[];
  cardLinks: CardLink[];
  contacts: Contact[];
  appointments: Appointment[];
  appointmentTypes: AppointmentType[];
  opportunities: Opportunity[];
  sales: Sale[];
  salePayments: SalePayment[];
  activities: Activity[];
  contactEvents: ContactEvent[];
  visitors: Visitor[];
  sessions: TrackingSession[];
  trackingEvents: TrackingEvent[];
  attribution: Attribution[];
  entitlements: PlanEntitlement[];
  activeMembersCount: number;
}

export interface CurrencyTotals {
  currency: string;
  soldCents: number;
  collectedCents: number;
  pendingCents: number;
  overdueCents: number;
}

export interface TrendPoint {
  dateKey: string;
  label: string;
  salesCents: number;
  prevSalesCents: number;
  leads: number;
  prevLeads: number;
  visitors: number;
  prevVisitors: number;
}

export interface FunnelSummaryRow {
  id: string;
  name: string;
  slug: string;
  status: Funnel['status'];
  pagesCount: number;
  publishedPagesCount: number;
  draftPagesCount: number;
  views: number;
  leads: number;
}

export interface SourceSummaryRow {
  source: string;
  visitors: number;
  leads: number;
  conversionRate: number;
}

export interface UpcomingAppointmentRow {
  id: string;
  contactName: string;
  typeName: string;
  startsAt: string;
  status: Appointment['status'];
}

export interface RecentActivityRow {
  id: string;
  type: string;
  contactName: string;
  occurredAt: string;
  source: string | null;
}

export interface DashboardAlert {
  id: string;
  tone: 'warning' | 'danger' | 'info';
  kind: 'unpublished_funnel' | 'unpublished_pages' | 'contacts_80' | 'contacts_100';
  funnelName?: string;
  count?: number;
  percent?: number;
}

export interface DashboardMetrics {
  period: DashboardPeriod;
  periodDays: number;
  primaryCurrency: string;
  visitorsCount: number;
  visitorsDelta: number | null;
  leadsCount: number;
  leadsDelta: number | null;
  appointmentsCount: number;
  appointmentsDelta: number | null;
  appointmentsByStatus: {
    scheduled: number;
    completed: number;
    no_show: number;
    canceled: number;
  };
  opportunitiesCount: number;
  salesCount: number;
  salesValueDelta: number | null;
  currencyTotals: CurrencyTotals[];
  series: TrendPoint[];
  recentFunnels: FunnelSummaryRow[];
  sources: SourceSummaryRow[];
  upcomingAppointments: UpcomingAppointmentRow[];
  recentActivity: RecentActivityRow[];
  pendingTasks: Array<Activity & { contactName: string }>;
  alerts: DashboardAlert[];
  cardViews: number;
  cardClicks: number;
  cardCtr: number;
  formStarts: number;
  formSubmits: number;
  qualificationRate: number;
  contactsLimit: LimitEvaluation;
  funnelsLimit: LimitEvaluation;
}

function getPeriodDays(period: DashboardPeriod): number {
  if (period === '7d') return 7;
  if (period === '90d') return 90;
  return 30;
}

function calcDelta(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function toDateKey(iso: string): string {
  return iso.slice(0, 10);
}

function shiftDateUtc(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getTime());
  copy.setUTCDate(copy.getUTCDate() + deltaDays);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
}

export function computeDashboardMetrics(
  data: DashboardDataset,
  period: DashboardPeriod,
  defaultCurrency: string,
  locale: 'es' | 'en',
): DashboardMetrics {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const periodDays = getPeriodDays(period);
  const startCurrent = shiftDateUtc(now, -(periodDays - 1));
  const startPrev = shiftDateUtc(startCurrent, -periodDays);
  const startCurrentMs = startCurrent.getTime();
  const startPrevMs = startPrev.getTime();
  const endCurrentMs = now.getTime();

  const inCurrent = (iso: string | null | undefined) => {
    if (!iso) return false;
    const ms = Date.parse(iso);
    return ms >= startCurrentMs && ms <= endCurrentMs;
  };
  const inPrev = (iso: string | null | undefined) => {
    if (!iso) return false;
    const ms = Date.parse(iso);
    return ms >= startPrevMs && ms < startCurrentMs;
  };

  // Visitors (unique visitor_id from tracking_events or visitors table)
  const currVisitors = new Set<string>();
  const prevVisitors = new Set<string>();
  for (const v of data.visitors) {
    if (inCurrent(v.first_seen_at)) currVisitors.add(v.id);
    else if (inPrev(v.first_seen_at)) prevVisitors.add(v.id);
  }
  for (const ev of data.trackingEvents) {
    if (!ev.visitor_id) continue;
    if (inCurrent(ev.occurred_at)) currVisitors.add(ev.visitor_id);
    else if (inPrev(ev.occurred_at)) prevVisitors.add(ev.visitor_id);
  }

  // Leads
  const currLeads = data.contacts.filter((c) => inCurrent(c.created_at));
  const prevLeads = data.contacts.filter((c) => inPrev(c.created_at));

  // Appointments
  const currAppts = data.appointments.filter((a) => inCurrent(a.created_at));
  const prevAppts = data.appointments.filter((a) => inPrev(a.created_at));
  const appointmentsByStatus = {
    scheduled: 0,
    completed: 0,
    no_show: 0,
    canceled: 0,
  };
  for (const a of currAppts) {
    appointmentsByStatus[a.status] += 1;
  }

  // Opportunities & Sales
  const currOpps = data.opportunities.filter((o) => inCurrent(o.created_at));
  const currSales = data.sales.filter((s) => s.status !== 'canceled' && inCurrent(s.sold_at));
  const prevSales = data.sales.filter((s) => s.status !== 'canceled' && inPrev(s.sold_at));

  const currSoldSum = currSales.reduce((acc, s) => acc + s.total_amount_cents, 0);
  const prevSoldSum = prevSales.reduce((acc, s) => acc + s.total_amount_cents, 0);

  // Per-currency financial ledger (never converts currencies — Anexo A §10)
  const currencyMap = new Map<string, CurrencyTotals>();
  const ensureCurrency = (code: string) => {
    const existing = currencyMap.get(code);
    if (existing) return existing;
    const created: CurrencyTotals = {
      currency: code,
      soldCents: 0,
      collectedCents: 0,
      pendingCents: 0,
      overdueCents: 0,
    };
    currencyMap.set(code, created);
    return created;
  };

  for (const sale of currSales) {
    ensureCurrency(sale.currency).soldCents += sale.total_amount_cents;
  }

  for (const payment of data.salePayments) {
    if (payment.status === 'paid' && inCurrent(payment.paid_at)) {
      ensureCurrency(payment.currency).collectedCents += payment.amount_cents;
    } else if (payment.status === 'scheduled') {
      const bucket = ensureCurrency(payment.currency);
      if (payment.due_date && payment.due_date < todayStr) {
        bucket.overdueCents += payment.amount_cents;
      } else {
        bucket.pendingCents += payment.amount_cents;
      }
    }
  }

  if (currencyMap.size === 0) {
    ensureCurrency(defaultCurrency);
  }
  const currencyTotals = Array.from(currencyMap.values());
  const primaryCurrency = currencyTotals[0]?.currency ?? defaultCurrency;

  // Build trend chart series
  const intlLocale = locale === 'es' ? 'es-419' : 'en-US';
  const dayFormatter = new Intl.DateTimeFormat(intlLocale, {
    month: 'short',
    day: 'numeric',
  });

  const bucketCount = period === '90d' ? 12 : period === '30d' ? 10 : 7;
  const stepDays = periodDays / bucketCount;

  const series: TrendPoint[] = Array.from({ length: bucketCount }, (_, idx) => {
    const bStart = shiftDateUtc(startCurrent, Math.floor(idx * stepDays));
    const bEnd =
      idx === bucketCount - 1
        ? new Date(endCurrentMs + 86400000)
        : shiftDateUtc(startCurrent, Math.floor((idx + 1) * stepDays));
    const pStart = shiftDateUtc(bStart, -periodDays);
    const pEnd = shiftDateUtc(bEnd, -periodDays);

    const bStartMs = bStart.getTime();
    const bEndMs = bEnd.getTime();
    const pStartMs = pStart.getTime();
    const pEndMs = pEnd.getTime();

    let salesCents = 0;
    let prevSalesCents = 0;
    for (const sale of data.sales) {
      if (sale.status === 'canceled' || sale.currency !== primaryCurrency) continue;
      const ms = Date.parse(sale.sold_at);
      if (ms >= bStartMs && ms < bEndMs) salesCents += sale.total_amount_cents;
      else if (ms >= pStartMs && ms < pEndMs) prevSalesCents += sale.total_amount_cents;
    }

    let leads = 0;
    let prevLeadsCount = 0;
    for (const c of data.contacts) {
      const ms = Date.parse(c.created_at);
      if (ms >= bStartMs && ms < bEndMs) leads += 1;
      else if (ms >= pStartMs && ms < pEndMs) prevLeadsCount += 1;
    }

    const vSet = new Set<string>();
    const pvSet = new Set<string>();
    for (const ev of data.trackingEvents) {
      if (!ev.visitor_id) continue;
      const ms = Date.parse(ev.occurred_at);
      if (ms >= bStartMs && ms < bEndMs) vSet.add(ev.visitor_id);
      else if (ms >= pStartMs && ms < pEndMs) pvSet.add(ev.visitor_id);
    }

    return {
      dateKey: toDateKey(bStart.toISOString()),
      label: dayFormatter.format(bStart),
      salesCents,
      prevSalesCents,
      leads,
      prevLeads: prevLeadsCount,
      visitors: vSet.size,
      prevVisitors: pvSet.size,
    };
  });

  // Funnel summary rows
  const recentFunnels: FunnelSummaryRow[] = data.funnels
    .slice()
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .map((f) => {
      const pages = data.funnelPages.filter((p) => p.funnel_id === f.id);
      const publishedPagesCount = pages.filter((p) => p.status === 'published').length;
      const views = data.trackingEvents.filter(
        (ev) => ev.funnel_id === f.id && ev.event_name === 'page_viewed' && inCurrent(ev.occurred_at),
      ).length;
      const leads = new Set(
        data.trackingEvents
          .filter((ev) => ev.funnel_id === f.id && ev.contact_id && inCurrent(ev.occurred_at))
          .map((ev) => ev.contact_id),
      ).size;

      return {
        id: f.id,
        name: f.name,
        slug: f.slug,
        status: f.status,
        pagesCount: pages.length,
        publishedPagesCount,
        draftPagesCount: pages.length - publishedPagesCount,
        views,
        leads,
      };
    });

  // Sources / UTM breakdown
  const sourceStats = new Map<string, { visitors: Set<string>; leads: Set<string> }>();
  const ensureSource = (raw: string | null | undefined) => {
    const key = raw?.trim() || (locale === 'es' ? 'Directo' : 'Direct');
    const existing = sourceStats.get(key);
    if (existing) return existing;
    const created = { visitors: new Set<string>(), leads: new Set<string>() };
    sourceStats.set(key, created);
    return created;
  };
  for (const s of data.sessions) {
    if (inCurrent(s.started_at)) {
      ensureSource(s.utm_source).visitors.add(s.visitor_id);
    }
  }
  for (const attr of data.attribution) {
    if (attr.touch_type === 'first' && inCurrent(attr.touched_at)) {
      const bucket = ensureSource(attr.source);
      bucket.leads.add(attr.contact_id);
      if (attr.visitor_id) bucket.visitors.add(attr.visitor_id);
    }
  }
  const sources: SourceSummaryRow[] = Array.from(sourceStats.entries())
    .map(([source, vals]) => ({
      source,
      visitors: vals.visitors.size,
      leads: vals.leads.size,
      conversionRate:
        vals.visitors.size > 0
          ? Math.round((vals.leads.size / vals.visitors.size) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.leads - a.leads || b.visitors - a.visitors);

  // Maps for readable labels
  const contactNameMap = new Map(
    data.contacts.map((c) => [c.id, `${c.first_name} ${c.last_name}`.trim()]),
  );
  const typeNameMap = new Map(data.appointmentTypes.map((t) => [t.id, t.name]));

  // Upcoming appointments (future scheduled)
  const upcomingAppointments: UpcomingAppointmentRow[] = data.appointments
    .filter((a) => a.status === 'scheduled' && Date.parse(a.starts_at) >= Date.now() - 3600000)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      contactName: contactNameMap.get(a.contact_id) ?? '—',
      typeName: typeNameMap.get(a.appointment_type_id) ?? '—',
      startsAt: a.starts_at,
      status: a.status,
    }));

  // Recent activity (contact_events)
  const recentActivity: RecentActivityRow[] = data.contactEvents
    .slice()
    .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
    .slice(0, 6)
    .map((ev) => ({
      id: ev.id,
      type: ev.event_type,
      contactName: contactNameMap.get(ev.contact_id) ?? '—',
      occurredAt: ev.occurred_at,
      source: typeof ev.payload?.source === 'string' ? ev.payload.source : null,
    }));

  // Pending tasks
  const pendingTasks = data.activities
    .filter((act) => !act.completed_at)
    .sort((a, b) => {
      const da = a.due_at ? Date.parse(a.due_at) : Number.MAX_SAFE_INTEGER;
      const db = b.due_at ? Date.parse(b.due_at) : Number.MAX_SAFE_INTEGER;
      return da - db;
    })
    .slice(0, 5)
    .map((act) => ({
      ...act,
      contactName: contactNameMap.get(act.contact_id) ?? '—',
    }));

  // Card & Form metrics
  const cardViews = data.trackingEvents.filter(
    (ev) => ev.event_name === 'card_viewed' && inCurrent(ev.occurred_at),
  ).length;
  const cardClicks = data.trackingEvents.filter(
    (ev) => ev.event_name === 'card_link_clicked' && inCurrent(ev.occurred_at),
  ).length;
  const cardCtr = cardViews > 0 ? Math.round((cardClicks / cardViews) * 1000) / 10 : 0;

  const formStarts = data.trackingEvents.filter(
    (ev) => ev.event_name === 'form_started' && inCurrent(ev.occurred_at),
  ).length;
  const periodSubmissions = data.formSubmissions.filter((fs) => inCurrent(fs.submitted_at));
  const formSubmits = periodSubmissions.length;
  const qualifiedCount = periodSubmissions.filter((fs) => fs.is_qualified).length;
  const qualificationRate =
    formSubmits > 0 ? Math.round((qualifiedCount / formSubmits) * 1000) / 10 : 0;

  // Plan limits & real alerts
  const contactsLimit = evaluateNumericLimit(data.entitlements, 'max_contacts', data.contacts.length);
  const funnelsLimit = evaluateNumericLimit(data.entitlements, 'max_funnels', data.funnels.length);

  const alerts: DashboardAlert[] = [];
  if (contactsLimit.status === 'reached') {
    alerts.push({ id: 'contacts-100', tone: 'danger', kind: 'contacts_100', percent: contactsLimit.percent });
  } else if (contactsLimit.status === 'warning') {
    alerts.push({ id: 'contacts-80', tone: 'warning', kind: 'contacts_80', percent: contactsLimit.percent });
  }

  for (const f of recentFunnels) {
    if (f.status === 'draft') {
      alerts.push({
        id: `funnel-draft-${f.id}`,
        tone: 'info',
        kind: 'unpublished_funnel',
        funnelName: f.name,
      });
    } else if (f.draftPagesCount > 0) {
      alerts.push({
        id: `funnel-pages-draft-${f.id}`,
        tone: 'info',
        kind: 'unpublished_pages',
        funnelName: f.name,
        count: f.draftPagesCount,
      });
    }
  }

  return {
    period,
    periodDays,
    primaryCurrency,
    visitorsCount: currVisitors.size,
    visitorsDelta: calcDelta(currVisitors.size, prevVisitors.size),
    leadsCount: currLeads.length,
    leadsDelta: calcDelta(currLeads.length, prevLeads.length),
    appointmentsCount: currAppts.length,
    appointmentsDelta: calcDelta(currAppts.length, prevAppts.length),
    appointmentsByStatus,
    opportunitiesCount: currOpps.length,
    salesCount: currSales.length,
    salesValueDelta: calcDelta(currSoldSum, prevSoldSum),
    currencyTotals,
    series,
    recentFunnels,
    sources,
    upcomingAppointments,
    recentActivity,
    pendingTasks,
    alerts,
    cardViews,
    cardClicks,
    cardCtr,
    formStarts,
    formSubmits,
    qualificationRate,
    contactsLimit,
    funnelsLimit,
  };
}
