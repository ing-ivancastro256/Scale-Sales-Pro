import type {
  Activity,
  Appointment,
  AppointmentType,
  Attribution,
  CardLink,
  Contact,
  ContactStatus,
  Form,
  FormSubmission,
  Funnel,
  FunnelPage,
  Opportunity,
  Pipeline,
  PipelineStage,
  Sale,
  SalePayment,
  TrackingEvent,
  TrackingSession,
  VirtualCard,
  Visitor,
} from '@/types/database';
import {
  CONTACT_STATUSES,
  computeSaleFinancials,
  isActivityOverdue,
  isPaymentOverdue,
} from './crm';

export type AnalyticsPeriod = '7d' | '30d' | '90d' | 'all';
export type AttributionModel = 'first' | 'last';

export interface AnalyticsDataset {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  forms: Form[];
  formSubmissions: FormSubmission[];
  virtualCards: VirtualCard[];
  cardLinks: CardLink[];
  appointmentTypes: AppointmentType[];
  appointments: Appointment[];
  contacts: Contact[];
  pipelines: Pipeline[];
  pipelineStages: PipelineStage[];
  opportunities: Opportunity[];
  sales: Sale[];
  salePayments: SalePayment[];
  activities: Activity[];
  visitors: Visitor[];
  sessions: TrackingSession[];
  trackingEvents: TrackingEvent[];
  attribution: Attribution[];
}

export interface AnalyticsSeriesPoint {
  dateKey: string;
  label: string;
  visitors: number;
  prevVisitors: number;
  leads: number;
  prevLeads: number;
  appointments: number;
  prevAppointments: number;
  salesCents: number;
  prevSalesCents: number;
}

export interface FunnelStageStep {
  key:
    | 'visitors'
    | 'leads'
    | 'qualified'
    | 'appointments'
    | 'attended'
    | 'opportunities'
    | 'sales';
  count: number;
  rateFromPrev: number | null;
  rateFromStart: number | null;
}

export interface FunnelPerformanceRow {
  id: string;
  name: string;
  slug: string;
  status: Funnel['status'];
  views: number;
  starts: number;
  leads: number;
  appointments: number;
  salesCount: number;
  conversionRate: number;
  soldByCurrency: Record<string, number>;
}

export interface PagePerformanceRow {
  id: string;
  funnelId: string;
  funnelName: string;
  name: string;
  slug: string;
  pageType: FunnelPage['page_type'];
  position: number;
  status: FunnelPage['status'];
  views: number;
  buttonClicks: number;
  popupsOpened: number;
  countdownsExpired: number;
  stepRate: number | null;
}

export interface SourcePerformanceRow {
  key: string;
  source: string;
  medium: string;
  campaign: string;
  visitors: number;
  leads: number;
  appointments: number;
  salesCount: number;
  conversionRate: number;
  soldByCurrency: Record<string, number>;
}

export interface CardBlockPerformanceRow {
  id: string;
  label: string;
  blockType: CardLink['block_type'];
  clicks: number;
  sharePercent: number;
}

export interface FormPerformanceRow {
  id: string;
  name: string;
  formType: Form['form_type'];
  starts: number;
  submissions: number;
  completionRate: number;
  qualified: number;
  qualificationRate: number;
  avgScore: number;
}

export interface AppointmentTypePerformanceRow {
  id: string;
  name: string;
  total: number;
  scheduled: number;
  completed: number;
  noShow: number;
  canceled: number;
  attendanceRate: number;
  noShowRate: number;
}

export interface CurrencyBreakdownRow {
  currency: string;
  soldCents: number;
  collectedCents: number;
  pendingCents: number;
  overdueCents: number;
  openPipelineCents: number;
  salesCount: number;
}

export interface PipelineStageMetricRow {
  stageId: string;
  pipelineName: string;
  stageName: string;
  color: string;
  position: number;
  count: number;
  valueByCurrency: Record<string, number>;
}

export interface MethodBreakdownRow {
  method: string;
  count: number;
  amountByCurrency: Record<string, number>;
}

export interface ProductBreakdownRow {
  productName: string;
  salesCount: number;
  soldByCurrency: Record<string, number>;
}

export interface AnalyticsReport {
  period: AnalyticsPeriod;
  primaryCurrency: string;
  availableCurrencies: string[];
  hasPreviousComparison: boolean;
  // KPIs
  visitorsCount: number;
  visitorsDelta: number | null;
  leadsCount: number;
  leadsDelta: number | null;
  visitorToLeadRate: number;
  qualifiedLeadsCount: number;
  appointmentsCount: number;
  appointmentsDelta: number | null;
  attendedCount: number;
  attendanceRate: number;
  opportunitiesCount: number;
  salesCount: number;
  salesCountDelta: number | null;
  soldByCurrency: Record<string, number>;
  collectedByCurrency: Record<string, number>;
  pendingByCurrency: Record<string, number>;
  overdueByCurrency: Record<string, number>;
  openPipelineByCurrency: Record<string, number>;
  soldDeltaPrimary: number | null;
  // Overview
  series: AnalyticsSeriesPoint[];
  stageFunnel: FunnelStageStep[];
  // Funnels & Pages
  funnelRows: FunnelPerformanceRow[];
  pageRows: PagePerformanceRow[];
  // Sources
  sourceRows: SourcePerformanceRow[];
  // Assets
  cardViews: number;
  cardClicks: number;
  cardCtr: number;
  cardBlocks: CardBlockPerformanceRow[];
  formStarts: number;
  formSubmissions: number;
  formCompletionRate: number;
  formQualified: number;
  formQualificationRate: number;
  formRows: FormPerformanceRow[];
  calendarViews: number;
  apptScheduled: number;
  apptCompleted: number;
  apptNoShow: number;
  apptCanceled: number;
  apptAttendanceRate: number;
  apptNoShowRate: number;
  apptTypeRows: AppointmentTypePerformanceRow[];
  // CRM Reports (PRO crm_reports)
  currencyBreakdown: CurrencyBreakdownRow[];
  pipelineStagesBreakdown: PipelineStageMetricRow[];
  paymentMethodBreakdown: MethodBreakdownRow[];
  productBreakdown: ProductBreakdownRow[];
  contactsByStatus: Array<{ status: ContactStatus; count: number }>;
  activitiesCompleted: number;
  activitiesPending: number;
  activitiesOverdue: number;
  avgDaysToClose: number | null;
}

function addCurrency(map: Record<string, number>, currency: string | null | undefined, cents: number) {
  if (!cents) return;
  const key = (currency || 'USD').toUpperCase();
  map[key] = (map[key] ?? 0) + cents;
}

function roundPct(num: number, den: number): number {
  if (den <= 0) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function calcDelta(current: number, previous: number, enabled: boolean): number | null {
  if (!enabled) return null;
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function shiftDateUtc(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getTime());
  copy.setUTCDate(copy.getUTCDate() + deltaDays);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
}

export function computeAnalyticsReport(params: {
  dataset: AnalyticsDataset;
  period: AnalyticsPeriod;
  attributionModel: AttributionModel;
  funnelIdFilter: string;
  defaultCurrency: string;
  locale: 'es' | 'en';
  selectedCurrency?: string;
}): AnalyticsReport {
  const {
    dataset,
    period,
    attributionModel,
    funnelIdFilter,
    defaultCurrency,
    locale,
  } = params;

  const now = new Date();
  const nowMs = now.getTime();
  const todayStr = now.toISOString().slice(0, 10);
  const hasPrev = period !== 'all';
  const periodDays = period === '7d' ? 7 : period === '90d' ? 90 : period === '30d' ? 30 : 90;
  const startCurrent =
    period === 'all' ? null : shiftDateUtc(now, -(periodDays - 1));
  const startPrev = startCurrent ? shiftDateUtc(startCurrent, -periodDays) : null;
  const startCurrentMs = startCurrent ? startCurrent.getTime() : -Infinity;
  const startPrevMs = startPrev ? startPrev.getTime() : -Infinity;

  const inCurrent = (iso: string | null | undefined): boolean => {
    if (!iso) return false;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return false;
    return ms >= startCurrentMs && ms <= nowMs;
  };
  const inPrev = (iso: string | null | undefined): boolean => {
    if (!hasPrev || !iso) return false;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return false;
    return ms >= startPrevMs && ms < startCurrentMs;
  };

  // Optional funnel scope
  const hasFunnelFilter = Boolean(funnelIdFilter);
  const scopedEvents = hasFunnelFilter
    ? dataset.trackingEvents.filter((e) => e.funnel_id === funnelIdFilter)
    : dataset.trackingEvents;

  const scopedContactIds = new Set<string>();
  if (hasFunnelFilter) {
    for (const ev of scopedEvents) {
      if (ev.contact_id) scopedContactIds.add(ev.contact_id);
    }
    for (const fs of dataset.formSubmissions) {
      if (fs.funnel_id === funnelIdFilter && fs.contact_id) {
        scopedContactIds.add(fs.contact_id);
      }
    }
  }

  const contactsInScope = hasFunnelFilter
    ? dataset.contacts.filter((c) => scopedContactIds.has(c.id))
    : dataset.contacts;
  const appointmentsInScope = hasFunnelFilter
    ? dataset.appointments.filter((a) => scopedContactIds.has(a.contact_id))
    : dataset.appointments;
  const opportunitiesInScope = hasFunnelFilter
    ? dataset.opportunities.filter((o) => scopedContactIds.has(o.contact_id))
    : dataset.opportunities;
  const salesInScope = hasFunnelFilter
    ? dataset.sales.filter((s) => scopedContactIds.has(s.contact_id))
    : dataset.sales;

  // Currencies available
  const currencySet = new Set<string>([defaultCurrency.toUpperCase()]);
  for (const s of dataset.sales) currencySet.add((s.currency || 'USD').toUpperCase());
  for (const o of dataset.opportunities) currencySet.add((o.currency || 'USD').toUpperCase());
  const availableCurrencies = Array.from(currencySet);
  const primaryCurrency =
    params.selectedCurrency && currencySet.has(params.selectedCurrency.toUpperCase())
      ? params.selectedCurrency.toUpperCase()
      : availableCurrencies[0] ?? 'USD';

  // Unique visitors
  const currVisitors = new Set<string>();
  const prevVisitors = new Set<string>();
  if (!hasFunnelFilter) {
    for (const v of dataset.visitors) {
      if (inCurrent(v.first_seen_at)) currVisitors.add(v.id);
      else if (inPrev(v.first_seen_at)) prevVisitors.add(v.id);
    }
  }
  for (const ev of scopedEvents) {
    if (!ev.visitor_id) continue;
    if (inCurrent(ev.occurred_at)) currVisitors.add(ev.visitor_id);
    else if (inPrev(ev.occurred_at)) prevVisitors.add(ev.visitor_id);
  }

  // Contacts / leads
  const currContacts = contactsInScope.filter((c) => inCurrent(c.created_at));
  const prevContacts = contactsInScope.filter((c) => inPrev(c.created_at));
  const currQualifiedIds = new Set<string>();
  for (const c of currContacts) {
    if (
      c.status === 'qualified' ||
      c.status === 'appointment_scheduled' ||
      c.status === 'won'
    ) {
      currQualifiedIds.add(c.id);
    }
  }
  for (const fs of dataset.formSubmissions) {
    if (
      fs.is_qualified &&
      fs.contact_id &&
      inCurrent(fs.submitted_at) &&
      (!hasFunnelFilter || fs.funnel_id === funnelIdFilter)
    ) {
      currQualifiedIds.add(fs.contact_id);
    }
  }

  // Appointments
  const currAppts = appointmentsInScope.filter((a) => inCurrent(a.created_at));
  const prevAppts = appointmentsInScope.filter((a) => inPrev(a.created_at));
  const apptScheduled = currAppts.filter((a) => a.status === 'scheduled').length;
  const apptCompleted = currAppts.filter((a) => a.status === 'completed').length;
  const apptNoShow = currAppts.filter((a) => a.status === 'no_show').length;
  const apptCanceled = currAppts.filter((a) => a.status === 'canceled').length;
  const resolvedAppts = apptCompleted + apptNoShow;
  const apptAttendanceRate = roundPct(apptCompleted, resolvedAppts);
  const apptNoShowRate = roundPct(apptNoShow, resolvedAppts);

  // Opportunities & Sales (by sold_at, excluding canceled — Anexo A §10)
  const currOpps = opportunitiesInScope.filter((o) => inCurrent(o.created_at));
  const currSales = salesInScope.filter((s) => s.status !== 'canceled' && inCurrent(s.sold_at));
  const prevSales = salesInScope.filter((s) => s.status !== 'canceled' && inPrev(s.sold_at));
  const saleIdSetInScope = new Set(salesInScope.filter((s) => s.status !== 'canceled').map((s) => s.id));

  const soldByCurrency: Record<string, number> = {};
  const collectedByCurrency: Record<string, number> = {};
  const pendingByCurrency: Record<string, number> = {};
  const overdueByCurrency: Record<string, number> = {};
  const openPipelineByCurrency: Record<string, number> = {};

  for (const s of currSales) {
    addCurrency(soldByCurrency, s.currency, s.total_amount_cents);
  }
  for (const o of opportunitiesInScope) {
    if (o.status === 'open') {
      addCurrency(openPipelineByCurrency, o.currency, o.expected_amount_cents);
    }
  }

  // Collected = paid sale_payments by paid_at; Pending/Overdue = scheduled unpaid (overdue dynamically computed)
  for (const p of dataset.salePayments) {
    if (!saleIdSetInScope.has(p.sale_id) || p.status === 'void') continue;
    if (p.status === 'paid' && inCurrent(p.paid_at)) {
      addCurrency(collectedByCurrency, p.currency, p.amount_cents);
    } else if (p.status === 'scheduled') {
      addCurrency(pendingByCurrency, p.currency, p.amount_cents);
      if (isPaymentOverdue(p, todayStr)) {
        addCurrency(overdueByCurrency, p.currency, p.amount_cents);
      }
    }
  }

  // Fallback for sales with zero scheduled/paid payment records yet
  for (const s of salesInScope) {
    if (s.status === 'canceled') continue;
    const hasRows = dataset.salePayments.some((p) => p.sale_id === s.id && p.status !== 'void');
    if (!hasRows && s.total_amount_cents > 0) {
      addCurrency(pendingByCurrency, s.currency, s.total_amount_cents);
    }
  }

  const currSoldPrimary = soldByCurrency[primaryCurrency] ?? 0;
  const prevSoldPrimary = prevSales
    .filter((s) => (s.currency || 'USD').toUpperCase() === primaryCurrency)
    .reduce((acc, s) => acc + s.total_amount_cents, 0);

  // Trend series
  const intlLocale = locale === 'es' ? 'es-419' : 'en-US';
  const dayFormatter = new Intl.DateTimeFormat(intlLocale, {
    month: 'short',
    day: 'numeric',
  });
  const bucketCount = period === '7d' ? 7 : period === '30d' ? 10 : 12;
  const chartBaseStart = startCurrent ?? shiftDateUtc(now, -(periodDays - 1));
  const chartSpanDays = periodDays;
  const stepDays = chartSpanDays / bucketCount;

  const series: AnalyticsSeriesPoint[] = Array.from({ length: bucketCount }, (_, idx) => {
    const bStart = shiftDateUtc(chartBaseStart, Math.floor(idx * stepDays));
    const bEnd =
      idx === bucketCount - 1
        ? new Date(nowMs + 86400000)
        : shiftDateUtc(chartBaseStart, Math.floor((idx + 1) * stepDays));
    const pStart = shiftDateUtc(bStart, -chartSpanDays);
    const pEnd = shiftDateUtc(bEnd, -chartSpanDays);

    const bStartMs = bStart.getTime();
    const bEndMs = bEnd.getTime();
    const pStartMs = pStart.getTime();
    const pEndMs = pEnd.getTime();

    const vSet = new Set<string>();
    const pvSet = new Set<string>();
    for (const ev of scopedEvents) {
      if (!ev.visitor_id) continue;
      const ms = Date.parse(ev.occurred_at);
      if (ms >= bStartMs && ms < bEndMs) vSet.add(ev.visitor_id);
      else if (hasPrev && ms >= pStartMs && ms < pEndMs) pvSet.add(ev.visitor_id);
    }

    let leads = 0;
    let prevLeadsCount = 0;
    for (const c of contactsInScope) {
      const ms = Date.parse(c.created_at);
      if (ms >= bStartMs && ms < bEndMs) leads += 1;
      else if (hasPrev && ms >= pStartMs && ms < pEndMs) prevLeadsCount += 1;
    }

    let appts = 0;
    let prevApptsCount = 0;
    for (const a of appointmentsInScope) {
      const ms = Date.parse(a.created_at);
      if (ms >= bStartMs && ms < bEndMs) appts += 1;
      else if (hasPrev && ms >= pStartMs && ms < pEndMs) prevApptsCount += 1;
    }

    let salesCents = 0;
    let prevSalesCents = 0;
    for (const s of salesInScope) {
      if (s.status === 'canceled' || (s.currency || 'USD').toUpperCase() !== primaryCurrency) continue;
      const ms = Date.parse(s.sold_at);
      if (ms >= bStartMs && ms < bEndMs) salesCents += s.total_amount_cents;
      else if (hasPrev && ms >= pStartMs && ms < pEndMs) prevSalesCents += s.total_amount_cents;
    }

    return {
      dateKey: bStart.toISOString().slice(0, 10),
      label: dayFormatter.format(bStart),
      visitors: vSet.size,
      prevVisitors: pvSet.size,
      leads,
      prevLeads: prevLeadsCount,
      appointments: appts,
      prevAppointments: prevApptsCount,
      salesCents,
      prevSalesCents,
    };
  });

  // Conversion funnel stages
  const rawSteps: Array<{ key: FunnelStageStep['key']; count: number }> = [
    { key: 'visitors', count: currVisitors.size },
    { key: 'leads', count: currContacts.length },
    { key: 'qualified', count: currQualifiedIds.size },
    { key: 'appointments', count: currAppts.length },
    { key: 'attended', count: apptCompleted },
    { key: 'opportunities', count: currOpps.length },
    { key: 'sales', count: currSales.length },
  ];
  const baseCount = Math.max(1, rawSteps[0].count);
  const stageFunnel: FunnelStageStep[] = rawSteps.map((st, idx) => ({
    key: st.key,
    count: st.count,
    rateFromPrev: idx === 0 ? null : roundPct(st.count, rawSteps[idx - 1].count),
    rateFromStart: idx === 0 ? null : roundPct(st.count, baseCount),
  }));

  // Funnels & Pages breakdown
  const funnelRows: FunnelPerformanceRow[] = dataset.funnels
    .map((f) => {
      const fEvents = dataset.trackingEvents.filter(
        (e) => e.funnel_id === f.id && inCurrent(e.occurred_at),
      );
      const views = fEvents.filter((e) => e.event_name === 'page_viewed').length;
      const starts = fEvents.filter((e) => e.event_name === 'funnel_started').length;
      const fContactIds = new Set<string>();
      for (const e of fEvents) {
        if (e.contact_id) fContactIds.add(e.contact_id);
      }
      for (const fs of dataset.formSubmissions) {
        if (fs.funnel_id === f.id && fs.contact_id && inCurrent(fs.submitted_at)) {
          fContactIds.add(fs.contact_id);
        }
      }
      const fAppts = dataset.appointments.filter(
        (a) => fContactIds.has(a.contact_id) && inCurrent(a.created_at),
      ).length;
      const fSales = dataset.sales.filter(
        (s) => s.status !== 'canceled' && fContactIds.has(s.contact_id) && inCurrent(s.sold_at),
      );
      const fSoldByCurrency: Record<string, number> = {};
      for (const s of fSales) addCurrency(fSoldByCurrency, s.currency, s.total_amount_cents);

      return {
        id: f.id,
        name: f.name,
        slug: f.slug,
        status: f.status,
        views,
        starts,
        leads: fContactIds.size,
        appointments: fAppts,
        salesCount: fSales.length,
        conversionRate: roundPct(fContactIds.size, views),
        soldByCurrency: fSoldByCurrency,
      };
    })
    .sort((a, b) => b.views - a.views || b.leads - a.leads);

  const funnelNameMap = new Map(dataset.funnels.map((f) => [f.id, f.name]));
  const pagesToShow = hasFunnelFilter
    ? dataset.funnelPages.filter((p) => p.funnel_id === funnelIdFilter)
    : dataset.funnelPages;

  const pageRows: PagePerformanceRow[] = [];
  const groupedPages = new Map<string, FunnelPage[]>();
  for (const p of pagesToShow) {
    const arr = groupedPages.get(p.funnel_id) ?? [];
    arr.push(p);
    groupedPages.set(p.funnel_id, arr);
  }
  for (const [fId, list] of groupedPages.entries()) {
    const sorted = [...list].sort((a, b) => a.position - b.position);
    let prevViews: number | null = null;
    for (const p of sorted) {
      const pEvents = dataset.trackingEvents.filter(
        (e) => e.page_id === p.id && inCurrent(e.occurred_at),
      );
      const views = pEvents.filter((e) => e.event_name === 'page_viewed').length;
      const buttonClicks = pEvents.filter((e) => e.event_name === 'button_clicked').length;
      const popupsOpened = pEvents.filter((e) => e.event_name === 'popup_opened').length;
      const countdownsExpired = pEvents.filter((e) => e.event_name === 'countdown_expired').length;
      pageRows.push({
        id: p.id,
        funnelId: fId,
        funnelName: funnelNameMap.get(fId) ?? '—',
        name: p.name,
        slug: p.slug,
        pageType: p.page_type,
        position: p.position,
        status: p.status,
        views,
        buttonClicks,
        popupsOpened,
        countdownsExpired,
        stepRate: prevViews !== null ? roundPct(views, prevViews) : null,
      });
      prevViews = views;
    }
  }

  // Sources & UTM (First-Touch vs Last-Touch)
  const sourceMap = new Map<
    string,
    {
      source: string;
      medium: string;
      campaign: string;
      visitors: Set<string>;
      contacts: Set<string>;
    }
  >();
  const directLabel = locale === 'es' ? 'direct' : 'direct';
  const noneLabel = '—';
  const ensureSourceBucket = (
    rawSource: string | null | undefined,
    rawMedium: string | null | undefined,
    rawCampaign: string | null | undefined,
  ) => {
    const source = rawSource?.trim() || directLabel;
    const medium = rawMedium?.trim() || noneLabel;
    const campaign = rawCampaign?.trim() || noneLabel;
    const key = `${source}||${medium}||${campaign}`;
    const existing = sourceMap.get(key);
    if (existing) return existing;
    const created = {
      source,
      medium,
      campaign,
      visitors: new Set<string>(),
      contacts: new Set<string>(),
    };
    sourceMap.set(key, created);
    return created;
  };

  for (const s of dataset.sessions) {
    if (!inCurrent(s.started_at)) continue;
    ensureSourceBucket(s.utm_source, s.utm_medium, s.utm_campaign).visitors.add(s.visitor_id);
  }
  for (const attr of dataset.attribution) {
    if (attr.touch_type !== attributionModel || !inCurrent(attr.touched_at)) continue;
    if (hasFunnelFilter && !scopedContactIds.has(attr.contact_id)) continue;
    const bucket = ensureSourceBucket(attr.source, attr.medium, attr.campaign);
    bucket.contacts.add(attr.contact_id);
    if (attr.visitor_id) bucket.visitors.add(attr.visitor_id);
  }

  const sourceRows: SourcePerformanceRow[] = Array.from(sourceMap.entries())
    .map(([key, bucket]) => {
      const sAppts = dataset.appointments.filter(
        (a) => bucket.contacts.has(a.contact_id) && inCurrent(a.created_at),
      ).length;
      const sSales = dataset.sales.filter(
        (s) => s.status !== 'canceled' && bucket.contacts.has(s.contact_id) && inCurrent(s.sold_at),
      );
      const sSold: Record<string, number> = {};
      for (const s of sSales) addCurrency(sSold, s.currency, s.total_amount_cents);
      return {
        key,
        source: bucket.source,
        medium: bucket.medium,
        campaign: bucket.campaign,
        visitors: bucket.visitors.size,
        leads: bucket.contacts.size,
        appointments: sAppts,
        salesCount: sSales.length,
        conversionRate: roundPct(bucket.contacts.size, bucket.visitors.size),
        soldByCurrency: sSold,
      };
    })
    .sort((a, b) => b.leads - a.leads || b.visitors - a.visitors);

  // Virtual Card performance
  const cardViews = dataset.trackingEvents.filter(
    (e) => e.event_name === 'card_viewed' && inCurrent(e.occurred_at),
  ).length;
  const cardClickEvents = dataset.trackingEvents.filter(
    (e) => e.event_name === 'card_link_clicked' && inCurrent(e.occurred_at),
  );
  const cardClicks = cardClickEvents.length;
  const cardCtr = roundPct(cardClicks, cardViews);
  const cardBlocks: CardBlockPerformanceRow[] = dataset.cardLinks
    .map((lnk) => {
      const clicks = cardClickEvents.filter((e) => e.element_id === lnk.id).length;
      return {
        id: lnk.id,
        label: lnk.label || lnk.block_type,
        blockType: lnk.block_type,
        clicks,
        sharePercent: roundPct(clicks, cardClicks),
      };
    })
    .sort((a, b) => b.clicks - a.clicks);

  // Forms performance
  const formStartEvents = scopedEvents.filter(
    (e) => e.event_name === 'form_started' && inCurrent(e.occurred_at),
  );
  const submissionsInPeriod = dataset.formSubmissions.filter(
    (fs) =>
      inCurrent(fs.submitted_at) && (!hasFunnelFilter || fs.funnel_id === funnelIdFilter),
  );
  const formStarts = formStartEvents.length;
  const formSubmissionsCount = submissionsInPeriod.length;
  const formQualified = submissionsInPeriod.filter((fs) => fs.is_qualified).length;
  const formCompletionRate = roundPct(formSubmissionsCount, formStarts);
  const formQualificationRate = roundPct(formQualified, formSubmissionsCount);

  const formRows: FormPerformanceRow[] = dataset.forms
    .map((f) => {
      const starts = formStartEvents.filter((e) => e.properties?.form_id === f.id).length;
      const subs = submissionsInPeriod.filter((fs) => fs.form_id === f.id);
      const qualified = subs.filter((fs) => fs.is_qualified).length;
      const avgScore =
        subs.length > 0
          ? Math.round((subs.reduce((acc, s) => acc + s.score, 0) / subs.length) * 10) / 10
          : 0;
      return {
        id: f.id,
        name: f.name,
        formType: f.form_type,
        starts,
        submissions: subs.length,
        completionRate: roundPct(subs.length, starts),
        qualified,
        qualificationRate: roundPct(qualified, subs.length),
        avgScore,
      };
    })
    .sort((a, b) => b.submissions - a.submissions || b.starts - a.starts);

  // Calendar performance
  const calendarViews = scopedEvents.filter(
    (e) => e.event_name === 'calendar_viewed' && inCurrent(e.occurred_at),
  ).length;
  const apptTypeRows: AppointmentTypePerformanceRow[] = dataset.appointmentTypes
    .map((at) => {
      const list = currAppts.filter((a) => a.appointment_type_id === at.id);
      const scheduled = list.filter((a) => a.status === 'scheduled').length;
      const completed = list.filter((a) => a.status === 'completed').length;
      const noShow = list.filter((a) => a.status === 'no_show').length;
      const canceled = list.filter((a) => a.status === 'canceled').length;
      const resolved = completed + noShow;
      return {
        id: at.id,
        name: at.name,
        total: list.length,
        scheduled,
        completed,
        noShow,
        canceled,
        attendanceRate: roundPct(completed, resolved),
        noShowRate: roundPct(noShow, resolved),
      };
    })
    .sort((a, b) => b.total - a.total);

  // CRM Reports (PRO crm_reports)
  const currencyRowsMap = new Map<string, CurrencyBreakdownRow>();
  const ensureCurrRow = (code: string) => {
    const key = (code || 'USD').toUpperCase();
    const existing = currencyRowsMap.get(key);
    if (existing) return existing;
    const created: CurrencyBreakdownRow = {
      currency: key,
      soldCents: 0,
      collectedCents: 0,
      pendingCents: 0,
      overdueCents: 0,
      openPipelineCents: 0,
      salesCount: 0,
    };
    currencyRowsMap.set(key, created);
    return created;
  };
  for (const s of currSales) {
    const r = ensureCurrRow(s.currency);
    r.soldCents += s.total_amount_cents;
    r.salesCount += 1;
  }
  for (const [curr, cents] of Object.entries(collectedByCurrency)) {
    ensureCurrRow(curr).collectedCents += cents;
  }
  for (const [curr, cents] of Object.entries(pendingByCurrency)) {
    ensureCurrRow(curr).pendingCents += cents;
  }
  for (const [curr, cents] of Object.entries(overdueByCurrency)) {
    ensureCurrRow(curr).overdueCents += cents;
  }
  for (const [curr, cents] of Object.entries(openPipelineByCurrency)) {
    ensureCurrRow(curr).openPipelineCents += cents;
  }
  const currencyBreakdown = Array.from(currencyRowsMap.values());

  const pipelineNameMap = new Map(dataset.pipelines.map((p) => [p.id, p.name]));
  const pipelineStagesBreakdown: PipelineStageMetricRow[] = dataset.pipelineStages
    .slice()
    .sort((a, b) => a.pipeline_id.localeCompare(b.pipeline_id) || a.position - b.position)
    .map((st) => {
      const stageOpps = opportunitiesInScope.filter((o) => o.stage_id === st.id);
      const valByCurr: Record<string, number> = {};
      for (const o of stageOpps) {
        addCurrency(valByCurr, o.currency, o.expected_amount_cents);
      }
      return {
        stageId: st.id,
        pipelineName: pipelineNameMap.get(st.pipeline_id) ?? '—',
        stageName: st.name,
        color: st.color,
        position: st.position,
        count: stageOpps.length,
        valueByCurrency: valByCurr,
      };
    });

  const methodMap = new Map<string, MethodBreakdownRow>();
  for (const p of dataset.salePayments) {
    if (p.status !== 'paid' || !saleIdSetInScope.has(p.sale_id) || !inCurrent(p.paid_at)) continue;
    const key = p.method || 'otro';
    const existing = methodMap.get(key) ?? { method: key, count: 0, amountByCurrency: {} };
    existing.count += 1;
    addCurrency(existing.amountByCurrency, p.currency, p.amount_cents);
    methodMap.set(key, existing);
  }
  const paymentMethodBreakdown = Array.from(methodMap.values()).sort((a, b) => b.count - a.count);

  const productMap = new Map<string, ProductBreakdownRow>();
  for (const s of currSales) {
    const key = s.product_name?.trim() || '—';
    const existing = productMap.get(key) ?? { productName: key, salesCount: 0, soldByCurrency: {} };
    existing.salesCount += 1;
    addCurrency(existing.soldByCurrency, s.currency, s.total_amount_cents);
    productMap.set(key, existing);
  }
  const productBreakdown = Array.from(productMap.values()).sort((a, b) => b.salesCount - a.salesCount);

  const contactsByStatus = CONTACT_STATUSES.map((status) => ({
    status,
    count: contactsInScope.filter((c) => c.status === status && !c.archived_at).length,
  }));

  const activitiesCompleted = dataset.activities.filter((a) => Boolean(a.completed_at)).length;
  const activitiesPending = dataset.activities.filter((a) => !a.completed_at).length;
  const activitiesOverdue = dataset.activities.filter((a) => isActivityOverdue(a)).length;

  // Average days from contact creation to sale sold_at (for non-canceled sales)
  const contactMap = new Map(dataset.contacts.map((c) => [c.id, c]));
  const closeDurations: number[] = [];
  for (const s of currSales) {
    const c = contactMap.get(s.contact_id);
    if (!c) continue;
    const startMs = Date.parse(c.created_at);
    const endMs = Date.parse(s.sold_at);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      closeDurations.push((endMs - startMs) / 86400000);
    }
  }
  const avgDaysToClose =
    closeDurations.length > 0
      ? Math.round((closeDurations.reduce((a, b) => a + b, 0) / closeDurations.length) * 10) / 10
      : null;

  // Touch computeSaleFinancials for type/reference sanity when filtering pending sales
  void computeSaleFinancials;

  return {
    period,
    primaryCurrency,
    availableCurrencies,
    hasPreviousComparison: hasPrev,
    visitorsCount: currVisitors.size,
    visitorsDelta: calcDelta(currVisitors.size, prevVisitors.size, hasPrev),
    leadsCount: currContacts.length,
    leadsDelta: calcDelta(currContacts.length, prevContacts.length, hasPrev),
    visitorToLeadRate: roundPct(currContacts.length, currVisitors.size),
    qualifiedLeadsCount: currQualifiedIds.size,
    appointmentsCount: currAppts.length,
    appointmentsDelta: calcDelta(currAppts.length, prevAppts.length, hasPrev),
    attendedCount: apptCompleted,
    attendanceRate: apptAttendanceRate,
    opportunitiesCount: currOpps.length,
    salesCount: currSales.length,
    salesCountDelta: calcDelta(currSales.length, prevSales.length, hasPrev),
    soldByCurrency,
    collectedByCurrency,
    pendingByCurrency,
    overdueByCurrency,
    openPipelineByCurrency,
    soldDeltaPrimary: calcDelta(currSoldPrimary, prevSoldPrimary, hasPrev),
    series,
    stageFunnel,
    funnelRows,
    pageRows,
    sourceRows,
    cardViews,
    cardClicks,
    cardCtr,
    cardBlocks,
    formStarts,
    formSubmissions: formSubmissionsCount,
    formCompletionRate,
    formQualified,
    formQualificationRate,
    formRows,
    calendarViews,
    apptScheduled,
    apptCompleted,
    apptNoShow,
    apptCanceled,
    apptAttendanceRate,
    apptNoShowRate,
    apptTypeRows,
    currencyBreakdown,
    pipelineStagesBreakdown,
    paymentMethodBreakdown,
    productBreakdown,
    contactsByStatus,
    activitiesCompleted,
    activitiesPending,
    activitiesOverdue,
    avgDaysToClose,
  };
}

function escapeCsvCell(raw: unknown): string {
  const str = raw == null ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
}

export function buildAnalyticsOverviewCsv(report: AnalyticsReport): string {
  return toCsv(
    ['date', 'visitors', 'prev_visitors', 'leads', 'prev_leads', 'appointments', 'sales_cents'],
    report.series.map((p) => [
      p.dateKey,
      p.visitors,
      p.prevVisitors,
      p.leads,
      p.prevLeads,
      p.appointments,
      p.salesCents,
    ]),
  );
}

export function buildAnalyticsFunnelsCsv(report: AnalyticsReport): string {
  return toCsv(
    ['funnel', 'page', 'type', 'status', 'views', 'button_clicks', 'popups_opened', 'countdowns_expired', 'step_rate_pct'],
    report.pageRows.map((p) => [
      p.funnelName,
      p.name,
      p.pageType,
      p.status,
      p.views,
      p.buttonClicks,
      p.popupsOpened,
      p.countdownsExpired,
      p.stepRate ?? '',
    ]),
  );
}

export function buildAnalyticsSourcesCsv(report: AnalyticsReport): string {
  return toCsv(
    ['source', 'medium', 'campaign', 'visitors', 'leads', 'appointments', 'sales_count', 'conversion_rate_pct'],
    report.sourceRows.map((s) => [
      s.source,
      s.medium,
      s.campaign,
      s.visitors,
      s.leads,
      s.appointments,
      s.salesCount,
      s.conversionRate,
    ]),
  );
}

export function buildAnalyticsCrmCsv(report: AnalyticsReport): string {
  return toCsv(
    ['currency', 'sales_count', 'sold_cents', 'collected_cents', 'pending_cents', 'overdue_cents', 'open_pipeline_cents'],
    report.currencyBreakdown.map((r) => [
      r.currency,
      r.salesCount,
      r.soldCents,
      r.collectedCents,
      r.pendingCents,
      r.overdueCents,
      r.openPipelineCents,
    ]),
  );
}
