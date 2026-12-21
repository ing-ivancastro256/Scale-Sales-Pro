'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Calendar,
  Compass,
  Download,
  Filter,
  IdCard,
  Layers,
  Lock,
  TrendingUp,
} from 'lucide-react';
import {
  buildAnalyticsCrmCsv,
  buildAnalyticsFunnelsCsv,
  buildAnalyticsOverviewCsv,
  buildAnalyticsSourcesCsv,
  computeAnalyticsReport,
  type AnalyticsDataset,
  type AnalyticsPeriod,
  type AttributionModel,
} from '@/domain/analytics';
import { formatCents, formatCurrencyTotals } from '@/domain/crm';
import { hasFeatureEntitlement } from '@/domain/entitlements';
import { loadAnalyticsDataset } from '@/services/analytics';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type AnalyticsTab = 'overview' | 'funnels' | 'sources' | 'assets' | 'crm_reports';
type TrendMetric = 'visitors' | 'leads' | 'appointments' | 'sales';

interface AnalyticsViewProps {
  onGoToPlans: () => void;
}

function DeltaBadge({ delta, label }: { delta: number | null; label: string }) {
  if (delta === null) return null;
  const positive = delta >= 0;
  return (
    <span
      title={label}
      className={cn(
        'text-[11.5px] font-semibold tabular-nums',
        positive ? 'text-delta-pos' : 'text-delta-neg',
      )}
    >
      {positive ? `+${delta}%` : `${delta}%`}
    </span>
  );
}

export function AnalyticsView({ onGoToPlans }: AnalyticsViewProps) {
  const { session, activeEntitlements, t, locale, effectiveTheme } = useApp();
  const at = t.analytics;
  const orgId = session?.organization.id ?? '';
  const defaultCurrency = session?.organization.default_currency ?? 'USD';

  const canCrmReports = hasFeatureEntitlement(activeEntitlements, 'crm_reports');
  const canPayments = hasFeatureEntitlement(activeEntitlements, 'crm_payments');

  const [dataset, setDataset] = useState<AnalyticsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AnalyticsTab>('overview');
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [funnelIdFilter, setFunnelIdFilter] = useState('');
  const [attributionModel, setAttributionModel] = useState<AttributionModel>('first');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('visitors');
  const [selectedCurrency, setSelectedCurrency] = useState<string>(defaultCurrency);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    void loadAnalyticsDataset(orgId)
      .then((loaded) => {
        if (active) setDataset(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId]);

  const report = useMemo(() => {
    if (!dataset) return null;
    return computeAnalyticsReport({
      dataset,
      period,
      attributionModel,
      funnelIdFilter,
      defaultCurrency,
      locale,
      selectedCurrency,
    });
  }, [dataset, period, attributionModel, funnelIdFilter, defaultCurrency, locale, selectedCurrency]);

  // ScaleV3 official chart palette (Anexo B §3)
  const isDark = effectiveTheme === 'dark';
  const cPrimary = isDark ? '#EDEDED' : '#0D0D0D';
  const cPrev = isDark ? '#767676' : '#9A9A9A';
  const cTeal = '#0D9488';
  const cAmber = isDark ? '#D97706' : '#B45309';
  const cRose = isDark ? '#D55181' : '#DB3D6D';
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(13,13,13,0.07)';
  const tickColor = isDark ? '#9F9F9F' : '#5D5D5D';
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#FFFFFF' : '#303030',
    color: isDark ? '#0D0D0D' : '#EDEDED',
    border: 'none',
    borderRadius: '8px',
    fontSize: '12px',
    boxShadow: '0 10px 26px rgba(0,0,0,0.18)',
  };

  const handleExportCsv = () => {
    if (!report) return;
    let csv = '';
    let fileSuffix = 'overview';
    if (tab === 'funnels') {
      csv = buildAnalyticsFunnelsCsv(report);
      fileSuffix = 'funnels-pages';
    } else if (tab === 'sources') {
      csv = buildAnalyticsSourcesCsv(report);
      fileSuffix = `sources-${attributionModel}`;
    } else if (tab === 'crm_reports' && canCrmReports) {
      csv = buildAnalyticsCrmCsv(report);
      fileSuffix = 'crm-reports';
    } else {
      csv = buildAnalyticsOverviewCsv(report);
      fileSuffix = 'overview';
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ssp-analytics-${fileSuffix}-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(at.csvExported);
  };

  if (loading || !dataset || !report) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-16 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
      </div>
    );
  }

  const trendData = report.series.map((p) => ({
    label: p.label,
    current:
      trendMetric === 'sales'
        ? p.salesCents / 100
        : trendMetric === 'leads'
          ? p.leads
          : trendMetric === 'appointments'
            ? p.appointments
            : p.visitors,
    previous:
      trendMetric === 'sales'
        ? p.prevSalesCents / 100
        : trendMetric === 'leads'
          ? p.prevLeads
          : trendMetric === 'appointments'
            ? p.prevAppointments
            : p.prevVisitors,
  }));

  const hasTrendData = trendData.some((d) => d.current > 0 || d.previous > 0);
  const maxFunnelStageCount = Math.max(1, ...report.stageFunnel.map((s) => s.count));

  const tabs: Array<{ id: AnalyticsTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: at.tabs.overview, icon: TrendingUp },
    { id: 'funnels', label: at.tabs.funnels, icon: Filter },
    { id: 'sources', label: at.tabs.sources, icon: Compass },
    { id: 'assets', label: at.tabs.assets, icon: Layers },
    { id: 'crm_reports', label: at.tabs.crmReports, icon: BarChart3 },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="inline-flex w-fit items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[11.5px] font-semibold text-text-secondary">
            {at.badge}
          </span>
          <h1 className="text-[24px] font-semibold tracking-tight text-text-primary">
            {at.title}
          </h1>
          <p className="text-[13.5px] text-text-secondary max-w-2xl">{at.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Period selector */}
          <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5">
            {(['7d', '30d', '90d', 'all'] as AnalyticsPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={cn(
                  'h-7 px-2.5 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap',
                  period === p
                    ? 'bg-surface-elevated text-text-primary surface-ring'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {at.periods[p]}
              </button>
            ))}
          </div>

          <select
            value={funnelIdFilter}
            onChange={(e) => setFunnelIdFilter(e.target.value)}
            aria-label={at.funnelFilterAll}
            className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] text-text-primary"
          >
            <option value="">{at.funnelFilterAll}</option>
            {dataset.funnels.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <Button size="sm" variant="secondary" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            {at.exportCsv}
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">{at.kpis.visitors}</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold tabular-nums text-text-primary">
              {report.visitorsCount}
            </span>
            <DeltaBadge delta={report.visitorsDelta} label={at.vsPrev} />
          </div>
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">{at.kpis.leads}</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold tabular-nums text-text-primary">
              {report.leadsCount}
            </span>
            <DeltaBadge delta={report.leadsDelta} label={at.vsPrev} />
          </div>
          <span className="text-[11.5px] text-text-muted tabular-nums">
            {formatMessage(at.kpis.visitorToLead, { rate: report.visitorToLeadRate })}
          </span>
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            {at.kpis.appointments}
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold tabular-nums text-text-primary">
              {report.appointmentsCount}
            </span>
            <DeltaBadge delta={report.appointmentsDelta} label={at.vsPrev} />
          </div>
          <span className="text-[11.5px] text-text-muted tabular-nums">
            {formatMessage(at.kpis.attendanceRate, { rate: report.attendanceRate })}
          </span>
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">{at.kpis.soldValue}</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[18px] font-semibold tabular-nums text-text-primary break-words">
              {formatCurrencyTotals(report.soldByCurrency, report.primaryCurrency, locale)}
            </span>
            <DeltaBadge delta={report.soldDeltaPrimary} label={at.vsPrev} />
          </div>
          <span className="text-[11.5px] text-text-muted tabular-nums">
            {formatMessage(at.kpis.salesCount, { count: report.salesCount })}
          </span>
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-text-secondary">
              {at.kpis.collected}
            </span>
            {!canPayments && <Lock className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.6} />}
          </div>
          {canPayments ? (
            <>
              <span className="text-[18px] font-semibold tabular-nums text-delta-pos break-words">
                {formatCurrencyTotals(report.collectedByCurrency, report.primaryCurrency, locale)}
              </span>
              <span className="text-[11.5px] text-text-muted tabular-nums">
                {formatMessage(at.kpis.pendingAndOverdue, {
                  pending: formatCurrencyTotals(
                    report.pendingByCurrency,
                    report.primaryCurrency,
                    locale,
                  ),
                  overdue: formatCurrencyTotals(
                    report.overdueByCurrency,
                    report.primaryCurrency,
                    locale,
                  ),
                })}
              </span>
            </>
          ) : (
            <button
              type="button"
              onClick={onGoToPlans}
              className="text-left text-[12px] text-text-secondary hover:underline cursor-pointer pt-1"
            >
              {at.paymentsLockedHint}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-border-subtle pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-control)] text-[13px] font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-state-active text-text-primary font-semibold'
                  : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Trend Chart */}
          <div className="surface-card rounded-[var(--radius-panel)] p-5 sm:p-6 flex flex-col gap-5 xl:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {at.overview.trendTitle}
                </h2>
                <p className="text-[13px] text-text-secondary">{at.overview.trendSubtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {trendMetric === 'sales' && report.availableCurrencies.length > 1 && (
                  <select
                    value={report.primaryCurrency}
                    onChange={(e) => setSelectedCurrency(e.target.value)}
                    aria-label={at.currencyLabel}
                    className="h-7 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12px] font-semibold text-text-primary"
                  >
                    {report.availableCurrencies.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
                <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5">
                  {(['visitors', 'leads', 'appointments', 'sales'] as TrendMetric[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTrendMetric(m)}
                      className={cn(
                        'h-7 px-2.5 rounded-[6px] text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors',
                        trendMetric === m
                          ? 'bg-surface-elevated text-text-primary surface-ring'
                          : 'text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {at.overview.metrics[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {hasTrendData ? (
              <div className="h-[280px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="sspAnalyticsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={cPrimary} stopOpacity={isDark ? 0.16 : 0.1} />
                        <stop offset="100%" stopColor={cPrimary} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 12 }}
                      dy={8}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 12 }}
                      width={trendMetric === 'sales' ? 56 : 36}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val, name) => {
                        const num = typeof val === 'number' ? val : Number(val ?? 0);
                        const formatted =
                          trendMetric === 'sales'
                            ? formatCents(Math.round(num * 100), report.primaryCurrency, locale)
                            : String(num);
                        return [
                          formatted,
                          name === 'current' ? at.overview.seriesCurrent : at.overview.seriesPrev,
                        ];
                      }}
                    />
                    {report.hasPreviousComparison && (
                      <Area
                        type="monotone"
                        dataKey="previous"
                        stroke={cPrev}
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        fill="none"
                        dot={false}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="current"
                      stroke={cPrimary}
                      strokeWidth={2}
                      fill="url(#sspAnalyticsFill)"
                      dot={{ r: 3, fill: cPrimary, strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: cPrimary, strokeWidth: 0 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[280px] rounded-[var(--radius-card)] bg-surface-panel flex items-center justify-center p-6 text-center">
                <p className="text-[13.5px] text-text-secondary">{at.overview.emptyChart}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-5 text-[12px] text-text-secondary">
              <span className="inline-flex items-center gap-2">
                <span className="inline-block h-0.5 w-4" style={{ backgroundColor: cPrimary }} />
                {at.overview.seriesCurrent}
              </span>
              {report.hasPreviousComparison && (
                <span className="inline-flex items-center gap-2">
                  <span
                    className="inline-block h-0 w-4 border-t border-dashed"
                    style={{ borderColor: cPrev }}
                  />
                  {at.overview.seriesPrev}
                </span>
              )}
            </div>
          </div>

          {/* Stage Conversion Funnel */}
          <div className="surface-card rounded-[var(--radius-panel)] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[18px] font-semibold text-text-primary">
                {at.overview.stageTitle}
              </h2>
              <p className="text-[13px] text-text-secondary">{at.overview.stageSubtitle}</p>
            </div>
            <div className="flex flex-col gap-3">
              {report.stageFunnel.map((step) => {
                const widthPct = Math.max(4, Math.round((step.count / maxFunnelStageCount) * 100));
                return (
                  <div key={step.key} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="font-medium text-text-primary">
                        {at.overview.stages[step.key]}
                      </span>
                      <span className="font-semibold tabular-nums text-text-primary">
                        {step.count}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-[4px] bg-surface-inset overflow-hidden">
                      <div
                        className="h-full rounded-[4px] transition-all"
                        style={{ width: `${widthPct}%`, backgroundColor: cPrimary }}
                      />
                    </div>
                    {step.rateFromPrev !== null && step.rateFromStart !== null && (
                      <div className="flex items-center justify-between text-[11px] text-text-muted tabular-nums">
                        <span>{formatMessage(at.overview.stepFromPrev, { rate: step.rateFromPrev })}</span>
                        <span>{formatMessage(at.overview.stepFromStart, { rate: step.rateFromStart })}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB: FUNNELS & PAGES */}
      {tab === 'funnels' && (
        <div className="flex flex-col gap-4">
          {report.funnelRows.length > 0 && (
            <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-text-primary">
                {at.funnels.chartTitle}
              </h2>
              <div className="h-[240px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.funnelRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 12 }}
                      width={36}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="views" name={at.funnels.cols.views} fill={cPrev} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="leads" name={at.funnels.cols.leads} fill={cPrimary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="surface-card rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {at.funnels.tableFunnelsTitle}
              </h2>
            </div>
            {report.funnelRows.length === 0 ? (
              <p className="p-6 text-[13px] text-text-secondary text-center">
                {at.funnels.emptyFunnels}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-panel text-[12px] font-semibold text-text-secondary">
                      <th className="py-2.5 px-4">{at.funnels.cols.funnel}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.views}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.starts}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.leads}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.appointments}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.sales}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.convRate}</th>
                      <th className="py-2.5 px-4 text-right">{at.funnels.cols.sold}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {report.funnelRows.map((row) => (
                      <tr key={row.id} className="hover:bg-state-hover">
                        <td className="py-3 px-4 font-semibold text-text-primary">{row.name}</td>
                        <td className="py-3 px-4">{row.views}</td>
                        <td className="py-3 px-4">{row.starts}</td>
                        <td className="py-3 px-4">{row.leads}</td>
                        <td className="py-3 px-4">{row.appointments}</td>
                        <td className="py-3 px-4">{row.salesCount}</td>
                        <td className="py-3 px-4 font-medium">{row.conversionRate}%</td>
                        <td className="py-3 px-4 text-right font-semibold">
                          {formatCurrencyTotals(row.soldByCurrency, report.primaryCurrency, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="surface-card rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {at.funnels.tablePagesTitle}
              </h2>
            </div>
            {report.pageRows.length === 0 ? (
              <p className="p-6 text-[13px] text-text-secondary text-center">
                {at.funnels.emptyPages}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-panel text-[12px] font-semibold text-text-secondary">
                      <th className="py-2.5 px-4">{at.funnels.cols.page}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.funnel}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.type}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.views}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.clicks}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.popups}</th>
                      <th className="py-2.5 px-4">{at.funnels.cols.countdowns}</th>
                      <th className="py-2.5 px-4 text-right">{at.funnels.cols.stepRate}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {report.pageRows.map((p) => (
                      <tr key={p.id} className="hover:bg-state-hover">
                        <td className="py-3 px-4 font-semibold text-text-primary">{p.name}</td>
                        <td className="py-3 px-4 text-text-secondary">{p.funnelName}</td>
                        <td className="py-3 px-4">
                          <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                            {p.pageType}
                          </span>
                        </td>
                        <td className="py-3 px-4">{p.views}</td>
                        <td className="py-3 px-4">{p.buttonClicks}</td>
                        <td className="py-3 px-4">{p.popupsOpened}</td>
                        <td className="py-3 px-4">{p.countdownsExpired}</td>
                        <td className="py-3 px-4 text-right font-medium">
                          {p.stepRate !== null ? `${p.stepRate}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <p className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12.5px] text-text-secondary">
            {at.funnels.vslPendingNote}
          </p>
        </div>
      )}

      {/* TAB: SOURCES & UTM */}
      {tab === 'sources' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5">
              <button
                type="button"
                onClick={() => setAttributionModel('first')}
                className={cn(
                  'h-7 px-3 rounded-[6px] text-[12px] font-semibold cursor-pointer',
                  attributionModel === 'first'
                    ? 'bg-surface-elevated text-text-primary surface-ring'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {at.sources.modelFirst}
              </button>
              <button
                type="button"
                onClick={() => setAttributionModel('last')}
                className={cn(
                  'h-7 px-3 rounded-[6px] text-[12px] font-semibold cursor-pointer',
                  attributionModel === 'last'
                    ? 'bg-surface-elevated text-text-primary surface-ring'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {at.sources.modelLast}
              </button>
            </div>
          </div>

          {report.sourceRows.length > 0 && (
            <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-text-primary">
                {formatMessage(at.sources.chartTitle, {
                  model: attributionModel === 'first' ? at.sources.modelFirst : at.sources.modelLast,
                })}
              </h2>
              <div className="h-[240px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.sourceRows.slice(0, 8)}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="source"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: tickColor, fontSize: 12 }}
                      width={36}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey="visitors"
                      name={at.sources.cols.visitors}
                      fill={cPrev}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="leads"
                      name={at.sources.cols.leads}
                      fill={cTeal}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="surface-card rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {at.sources.tableTitle}
              </h2>
            </div>
            {report.sourceRows.length === 0 ? (
              <p className="p-6 text-[13px] text-text-secondary text-center">
                {at.sources.empty}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-panel text-[12px] font-semibold text-text-secondary">
                      <th className="py-2.5 px-4">{at.sources.cols.source}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.medium}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.campaign}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.visitors}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.leads}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.appointments}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.sales}</th>
                      <th className="py-2.5 px-4">{at.sources.cols.convRate}</th>
                      <th className="py-2.5 px-4 text-right">{at.sources.cols.sold}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {report.sourceRows.map((row) => (
                      <tr key={row.key} className="hover:bg-state-hover">
                        <td className="py-3 px-4 font-semibold text-text-primary">{row.source}</td>
                        <td className="py-3 px-4 text-text-secondary">{row.medium}</td>
                        <td className="py-3 px-4 text-text-secondary">{row.campaign}</td>
                        <td className="py-3 px-4">{row.visitors}</td>
                        <td className="py-3 px-4">{row.leads}</td>
                        <td className="py-3 px-4">{row.appointments}</td>
                        <td className="py-3 px-4">{row.salesCount}</td>
                        <td className="py-3 px-4 font-medium">{row.conversionRate}%</td>
                        <td className="py-3 px-4 text-right font-semibold">
                          {formatCurrencyTotals(row.soldByCurrency, report.primaryCurrency, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CARD, FORMS & CALENDAR */}
      {tab === 'assets' && (
        <div className="flex flex-col gap-5">
          {/* Virtual Card */}
          <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <IdCard className="h-4.5 w-4.5 text-text-primary" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold text-text-primary">
                  {at.assets.cardTitle}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[13px] tabular-nums">
                <span>
                  {at.assets.cardViews}: <strong>{report.cardViews}</strong>
                </span>
                <span>
                  {at.assets.cardClicks}: <strong>{report.cardClicks}</strong>
                </span>
                <span>
                  {at.assets.cardCtr}: <strong>{report.cardCtr}%</strong>
                </span>
              </div>
            </div>
            {report.cardBlocks.length === 0 ? (
              <p className="text-[13px] text-text-muted">{at.assets.cardBlocksEmpty}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {report.cardBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-[var(--radius-card)] bg-surface-panel px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-text-primary truncate">{b.label}</span>
                      <span className="rounded-[var(--radius-pill)] bg-surface-card border border-border-subtle px-2 py-0.5 text-[11px] text-text-secondary">
                        {b.blockType}
                      </span>
                    </div>
                    <span className="tabular-nums font-semibold text-text-primary shrink-0">
                      {b.clicks} ({b.sharePercent}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Forms */}
          <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4.5 w-4.5 text-text-primary" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold text-text-primary">
                  {at.assets.formsTitle}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[13px] tabular-nums">
                <span>
                  {at.assets.formStarts}: <strong>{report.formStarts}</strong>
                </span>
                <span>
                  {at.assets.formSubmits}: <strong>{report.formSubmissions}</strong>
                </span>
                <span>
                  {at.assets.formCompletion}: <strong>{report.formCompletionRate}%</strong>
                </span>
                <span>
                  {at.assets.formQualification}: <strong>{report.formQualificationRate}%</strong>
                </span>
              </div>
            </div>
            {report.formRows.length === 0 ? (
              <p className="text-[13px] text-text-muted">{at.assets.formsEmpty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-[12px] font-semibold text-text-secondary">
                      <th className="py-2 px-3">{at.assets.formCols.form}</th>
                      <th className="py-2 px-3">{at.assets.formCols.starts}</th>
                      <th className="py-2 px-3">{at.assets.formCols.submits}</th>
                      <th className="py-2 px-3">{at.assets.formCols.qualified}</th>
                      <th className="py-2 px-3">{at.assets.formCols.qualRate}</th>
                      <th className="py-2 px-3 text-right">{at.assets.formCols.avgScore}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {report.formRows.map((f) => (
                      <tr key={f.id}>
                        <td className="py-2.5 px-3 font-semibold text-text-primary">{f.name}</td>
                        <td className="py-2.5 px-3">{f.starts}</td>
                        <td className="py-2.5 px-3">{f.submissions}</td>
                        <td className="py-2.5 px-3">{f.qualified}</td>
                        <td className="py-2.5 px-3 font-medium">{f.qualificationRate}%</td>
                        <td className="py-2.5 px-3 text-right">{f.avgScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Calendar */}
          <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4.5 w-4.5 text-text-primary" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold text-text-primary">
                  {at.assets.calendarTitle}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[13px] tabular-nums">
                <span>
                  {at.assets.calendarViews}: <strong>{report.calendarViews}</strong>
                </span>
                <span>
                  {at.assets.attendanceRate}: <strong>{report.apptAttendanceRate}%</strong>
                </span>
                <span>
                  {at.assets.noShowRate}: <strong>{report.apptNoShowRate}%</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
              {[
                { label: at.assets.apptScheduled, value: report.apptScheduled },
                { label: at.assets.apptCompleted, value: report.apptCompleted },
                { label: at.assets.apptNoShow, value: report.apptNoShow },
                { label: at.assets.apptCanceled, value: report.apptCanceled },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[var(--radius-card)] bg-surface-panel px-3.5 py-2.5 flex flex-col gap-0.5"
                >
                  <span className="text-[11.5px] text-text-secondary">{stat.label}</span>
                  <span className="text-[18px] font-semibold tabular-nums text-text-primary">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>

            {report.apptTypeRows.length === 0 ? (
              <p className="text-[13px] text-text-muted">{at.assets.calendarEmpty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-[12px] font-semibold text-text-secondary">
                      <th className="py-2 px-3">{at.assets.apptCols.type}</th>
                      <th className="py-2 px-3">{at.assets.apptCols.total}</th>
                      <th className="py-2 px-3">{at.assets.apptCols.completed}</th>
                      <th className="py-2 px-3">{at.assets.apptCols.noShow}</th>
                      <th className="py-2 px-3">{at.assets.apptCols.canceled}</th>
                      <th className="py-2 px-3 text-right">{at.assets.apptCols.attendance}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {report.apptTypeRows.map((atRow) => (
                      <tr key={atRow.id}>
                        <td className="py-2.5 px-3 font-semibold text-text-primary">
                          {atRow.name}
                        </td>
                        <td className="py-2.5 px-3">{atRow.total}</td>
                        <td className="py-2.5 px-3">{atRow.completed}</td>
                        <td className="py-2.5 px-3">{atRow.noShow}</td>
                        <td className="py-2.5 px-3">{atRow.canceled}</td>
                        <td className="py-2.5 px-3 text-right font-medium">
                          {atRow.attendanceRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CRM REPORTS (PRO crm_reports) */}
      {tab === 'crm_reports' && (
        <div className="flex flex-col gap-4">
          {!canCrmReports ? (
            <div className="surface-card rounded-[var(--radius-card)] p-8 text-center flex flex-col items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-surface-inset flex items-center justify-center text-text-muted">
                <Lock className="h-5 w-5" strokeWidth={1.6} />
              </div>
              <div className="flex flex-col gap-1 max-w-md">
                <h3 className="text-[15px] font-semibold text-text-primary">
                  {at.featureLockedTitle}
                </h3>
                <p className="text-[13px] text-text-secondary">{at.featureLockedPro}</p>
              </div>
              <Button size="sm" variant="primary" onClick={onGoToPlans}>
                {at.upgradeButton}
              </Button>
            </div>
          ) : (
            <>
              {/* Sold vs Collected vs Pending vs Overdue by Currency */}
              <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[16px] font-semibold text-text-primary">
                    {at.crmReports.currencyTitle}
                  </h2>
                  <p className="text-[12.5px] text-text-secondary">
                    {at.crmReports.currencyNote}
                  </p>
                </div>

                {report.currencyBreakdown.length > 0 && (
                  <div className="h-[240px] w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={report.currencyBreakdown.map((r) => ({
                          currency: r.currency,
                          sold: r.soldCents / 100,
                          collected: r.collectedCents / 100,
                          pending: r.pendingCents / 100,
                          overdue: r.overdueCents / 100,
                        }))}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="currency"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: tickColor, fontSize: 12 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: tickColor, fontSize: 12 }}
                          width={52}
                        />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar
                          dataKey="sold"
                          name={at.crmReports.currencyCols.sold}
                          fill={cPrimary}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="collected"
                          name={at.crmReports.currencyCols.collected}
                          fill={cTeal}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="pending"
                          name={at.crmReports.currencyCols.pending}
                          fill={cAmber}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="overdue"
                          name={at.crmReports.currencyCols.overdue}
                          fill={cRose}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle bg-surface-panel text-[12px] font-semibold text-text-secondary">
                        <th className="py-2.5 px-3">{at.crmReports.currencyCols.currency}</th>
                        <th className="py-2.5 px-3">{at.crmReports.currencyCols.sales}</th>
                        <th className="py-2.5 px-3">{at.crmReports.currencyCols.sold}</th>
                        <th className="py-2.5 px-3">{at.crmReports.currencyCols.collected}</th>
                        <th className="py-2.5 px-3">{at.crmReports.currencyCols.pending}</th>
                        <th className="py-2.5 px-3">{at.crmReports.currencyCols.overdue}</th>
                        <th className="py-2.5 px-3 text-right">
                          {at.crmReports.currencyCols.pipeline}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle tabular-nums">
                      {report.currencyBreakdown.map((r) => (
                        <tr key={r.currency}>
                          <td className="py-2.5 px-3 font-semibold text-text-primary">
                            {r.currency}
                          </td>
                          <td className="py-2.5 px-3">{r.salesCount}</td>
                          <td className="py-2.5 px-3 font-medium">
                            {formatCents(r.soldCents, r.currency, locale)}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-delta-pos">
                            {formatCents(r.collectedCents, r.currency, locale)}
                          </td>
                          <td className="py-2.5 px-3">
                            {formatCents(r.pendingCents, r.currency, locale)}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-danger">
                            {formatCents(r.overdueCents, r.currency, locale)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {formatCents(r.openPipelineCents, r.currency, locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Pipeline Stages */}
                <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-3">
                  <h2 className="text-[15px] font-semibold text-text-primary">
                    {at.crmReports.pipelineTitle}
                  </h2>
                  {report.pipelineStagesBreakdown.length === 0 ? (
                    <p className="text-[13px] text-text-muted">{at.crmReports.pipelineEmpty}</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {report.pipelineStagesBreakdown.map((st) => (
                        <div
                          key={st.stageId}
                          className="rounded-[var(--radius-card)] bg-surface-panel px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: st.color }}
                            />
                            <span className="font-medium text-text-primary truncate">
                              {st.stageName}
                            </span>
                            <span className="text-[11.5px] text-text-muted">({st.count})</span>
                          </span>
                          <span className="tabular-nums font-semibold text-text-primary shrink-0">
                            {formatCurrencyTotals(
                              st.valueByCurrency,
                              report.primaryCurrency,
                              locale,
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Velocity & Contacts by Status */}
                <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
                  <h2 className="text-[15px] font-semibold text-text-primary">
                    {at.crmReports.velocityTitle}
                  </h2>
                  <div className="grid grid-cols-2 gap-3 text-[13px]">
                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3">
                      <span className="text-[11.5px] text-text-secondary">
                        {at.crmReports.avgDaysToClose}
                      </span>
                      <div className="text-[18px] font-semibold tabular-nums text-text-primary">
                        {report.avgDaysToClose !== null
                          ? formatMessage(at.crmReports.avgDaysValue, {
                              days: report.avgDaysToClose,
                            })
                          : '—'}
                      </div>
                    </div>
                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3">
                      <span className="text-[11.5px] text-text-secondary">
                        {at.crmReports.activitiesCompleted}
                      </span>
                      <div className="text-[18px] font-semibold tabular-nums text-text-primary">
                        {report.activitiesCompleted}
                      </div>
                    </div>
                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3">
                      <span className="text-[11.5px] text-text-secondary">
                        {at.crmReports.activitiesPending}
                      </span>
                      <div className="text-[18px] font-semibold tabular-nums text-text-primary">
                        {report.activitiesPending}
                      </div>
                    </div>
                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3">
                      <span className="text-[11.5px] text-text-secondary">
                        {at.crmReports.activitiesOverdue}
                      </span>
                      <div className="text-[18px] font-semibold tabular-nums text-danger">
                        {report.activitiesOverdue}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-2 border-t border-border-subtle">
                    <span className="text-[12.5px] font-semibold text-text-secondary">
                      {at.crmReports.statusTitle}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {report.contactsByStatus.map((row) => (
                        <span
                          key={row.status}
                          className="rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-1 text-[12px] text-text-primary tabular-nums"
                        >
                          {t.crm.statuses[row.status]}: <strong>{row.count}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Payment Methods */}
                <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-3">
                  <h2 className="text-[15px] font-semibold text-text-primary">
                    {at.crmReports.methodsTitle}
                  </h2>
                  {report.paymentMethodBreakdown.length === 0 ? (
                    <p className="text-[13px] text-text-muted">{at.crmReports.methodsEmpty}</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {report.paymentMethodBreakdown.map((m) => (
                        <div
                          key={m.method}
                          className="rounded-[var(--radius-card)] bg-surface-panel px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                        >
                          <span className="font-medium text-text-primary">
                            {t.crm.paymentMethods[
                              m.method as keyof typeof t.crm.paymentMethods
                            ] ?? m.method}{' '}
                            <span className="text-[11.5px] text-text-muted">({m.count})</span>
                          </span>
                          <span className="tabular-nums font-semibold text-text-primary">
                            {formatCurrencyTotals(
                              m.amountByCurrency,
                              report.primaryCurrency,
                              locale,
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Products */}
                <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-3">
                  <h2 className="text-[15px] font-semibold text-text-primary">
                    {at.crmReports.productsTitle}
                  </h2>
                  {report.productBreakdown.length === 0 ? (
                    <p className="text-[13px] text-text-muted">{at.crmReports.productsEmpty}</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {report.productBreakdown.map((p) => (
                        <div
                          key={p.productName}
                          className="rounded-[var(--radius-card)] bg-surface-panel px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                        >
                          <span className="font-medium text-text-primary truncate">
                            {p.productName}{' '}
                            <span className="text-[11.5px] text-text-muted">({p.salesCount})</span>
                          </span>
                          <span className="tabular-nums font-semibold text-text-primary shrink-0">
                            {formatCurrencyTotals(
                              p.soldByCurrency,
                              report.primaryCurrency,
                              locale,
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Footer notes */}
      <div className="flex flex-col gap-1 text-[12px] text-text-muted">
        <p>{at.planHistoryNote}</p>
        <p>{at.nextBlockNote}</p>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-[var(--radius-control)] bg-accent text-text-inverse px-4 py-2.5 text-[13px] font-medium shadow-[var(--shadow-elevated)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
