'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckSquare,
  CreditCard,
  DollarSign,
  Filter,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { DashboardTrendChart } from './trend-chart';
import type { DashboardMetrics, DashboardPeriod } from '@/domain/dashboard';
import { hasFeatureEntitlement } from '@/domain/entitlements';
import { formatCurrencyCents, formatDateTime, formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

export function DashboardView({
  metrics,
  period,
  onPeriodChange,
  onNavigate,
}: {
  metrics: DashboardMetrics;
  period: DashboardPeriod;
  onPeriodChange: (next: DashboardPeriod) => void;
  onNavigate: (view: string, tab?: string) => void;
}) {
  const { session, t, locale, activeEntitlements } = useApp();
  const hasCrmPayments = hasFeatureEntitlement(activeEntitlements, 'crm_payments');
  const tz = session?.organization.default_timezone ?? 'America/Lima';

  const primaryTotals = metrics.currencyTotals[0] ?? {
    currency: session?.organization.default_currency ?? 'USD',
    soldCents: 0,
    collectedCents: 0,
    pendingCents: 0,
    overdueCents: 0,
  };

  const renderDelta = (delta: number | null) => {
    if (delta === null) return null;
    const isPos = delta >= 0;
    const Icon = isPos ? TrendingUp : TrendingDown;
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[12px] font-semibold tabular-nums',
          isPos ? 'text-delta-pos' : 'text-delta-neg',
        )}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        {isPos ? '+' : ''}
        {delta}%
        <span className="font-normal text-text-muted hidden sm:inline">
          {t.dashboard.vsPrevious}
        </span>
      </span>
    );
  };

  const eventLabel = (type: string): string => {
    const map = t.dashboard.eventLabels as Record<string, string>;
    return map[type] ?? type;
  };

  const statusPill = (status: 'draft' | 'published' | 'archived') => {
    if (status === 'published') {
      return (
        <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-[var(--success-bg)] text-success px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap shrink-0">
          {t.dashboard.statusPublished}
        </span>
      );
    }
    if (status === 'archived') {
      return (
        <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset text-text-muted px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap shrink-0">
          {t.dashboard.statusArchived}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset text-text-secondary px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap shrink-0">
        {t.dashboard.statusDraft}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header row with period selector */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
            {t.dashboard.title}
          </h1>
          <p className="text-[14px] text-text-secondary">
            {formatMessage(t.dashboard.subtitle, { org: session?.organization.name ?? '' })}
          </p>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5">
          {(['7d', '30d', '90d'] as DashboardPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={cn(
                'h-8 px-3 rounded-[6px] text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer',
                period === p
                  ? 'bg-surface-elevated text-text-primary surface-ring'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t.dashboard.periods[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Active alerts (only shown when real conditions trigger) */}
      {metrics.alerts.length > 0 && (
        <div className="flex flex-col gap-2">
          {metrics.alerts.slice(0, 3).map((alert) => {
            const text =
              alert.kind === 'contacts_100'
                ? formatMessage(t.dashboard.alertContacts100, { percent: alert.percent ?? 100 })
                : alert.kind === 'contacts_80'
                  ? formatMessage(t.dashboard.alertContacts80, { percent: alert.percent ?? 80 })
                  : alert.kind === 'unpublished_funnel'
                    ? formatMessage(t.dashboard.alertUnpublishedFunnel, {
                        name: alert.funnelName ?? '',
                      })
                    : formatMessage(t.dashboard.alertUnpublishedPages, {
                        name: alert.funnelName ?? '',
                        count: alert.count ?? 0,
                      });

            const isLimit = alert.kind === 'contacts_80' || alert.kind === 'contacts_100';
            const toneClass =
              alert.tone === 'danger'
                ? 'bg-[var(--danger-bg)] text-danger'
                : alert.tone === 'warning'
                  ? 'bg-[var(--warning-bg)] warning-readable'
                  : 'bg-surface-panel text-text-secondary';

            return (
              <div
                key={alert.id}
                className={cn(
                  'rounded-[var(--radius-card)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[13px] font-medium',
                  toneClass,
                )}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{text}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    isLimit ? onNavigate('settings', 'plan') : onNavigate('funnels')
                  }
                  className="text-[12px] font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-75"
                >
                  {isLimit ? t.dashboard.openSettingsAction : t.dashboard.openFunnelsAction}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Row of 4 Primary Metric Cards (Anexo B §6.3) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-text-secondary">
            <Users className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="text-[13px] font-medium">{t.dashboard.kpis.visitors}</span>
          </div>
          <p className="text-[28px] font-semibold tracking-tight text-text-primary tabular-nums leading-none">
            {metrics.visitorsCount}
          </p>
          {renderDelta(metrics.visitorsDelta)}
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-text-secondary">
            <Filter className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="text-[13px] font-medium">{t.dashboard.kpis.leads}</span>
          </div>
          <p className="text-[28px] font-semibold tracking-tight text-text-primary tabular-nums leading-none">
            {metrics.leadsCount}
          </p>
          {renderDelta(metrics.leadsDelta)}
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-text-secondary">
            <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="text-[13px] font-medium">{t.dashboard.kpis.appointments}</span>
          </div>
          <p className="text-[28px] font-semibold tracking-tight text-text-primary tabular-nums leading-none">
            {metrics.appointmentsCount}
          </p>
          <span className="text-[12px] text-text-muted tabular-nums">
            {formatMessage(t.dashboard.appointmentsBreakdown, {
              scheduled: metrics.appointmentsByStatus.scheduled,
              completed: metrics.appointmentsByStatus.completed,
              noShow: metrics.appointmentsByStatus.no_show,
            })}
          </span>
        </div>

        <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-text-secondary">
            <DollarSign className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="text-[13px] font-medium">{t.dashboard.kpis.soldValue}</span>
          </div>
          <p className="text-[28px] font-semibold tracking-tight text-text-primary tabular-nums leading-none">
            {formatCurrencyCents(primaryTotals.soldCents, primaryTotals.currency, locale)}
          </p>
          {renderDelta(metrics.salesValueDelta)}
        </div>
      </div>

      {/* Financial Distinction Strip (Sold vs Collected vs Pending/Overdue) */}
      <div className="surface-card rounded-[var(--radius-panel)] p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[16px] font-semibold text-text-primary">
              {t.dashboard.financialTitle}
            </h2>
            <p className="text-[13px] text-text-secondary">{t.dashboard.financialSubtitle}</p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-text-secondary tabular-nums">
            <span>
              {t.dashboard.kpis.opportunities}:{' '}
              <strong className="text-text-primary font-semibold">
                {metrics.opportunitiesCount}
              </strong>
            </span>
            <span>
              {t.dashboard.kpis.closedSales}:{' '}
              <strong className="text-text-primary font-semibold">{metrics.salesCount}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {metrics.currencyTotals.map((row) => (
            <div
              key={row.currency}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-1">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary">
                  <DollarSign className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  {t.dashboard.kpis.soldValue} ({row.currency})
                </span>
                <span className="text-[22px] font-semibold text-text-primary tabular-nums">
                  {formatCurrencyCents(row.soldCents, row.currency, locale)}
                </span>
              </div>

              <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-1">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary">
                  <Wallet className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  {t.dashboard.kpis.cashCollected} ({row.currency})
                </span>
                <span className="text-[22px] font-semibold text-text-primary tabular-nums">
                  {formatCurrencyCents(row.collectedCents, row.currency, locale)}
                </span>
              </div>

              <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-1">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary">
                  <CreditCard className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  {t.dashboard.kpis.pendingBalance} ({row.currency})
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-[22px] font-semibold text-text-primary tabular-nums">
                    {formatCurrencyCents(row.pendingCents + row.overdueCents, row.currency, locale)}
                  </span>
                  {row.overdueCents > 0 && (
                    <span className="text-[12px] font-semibold text-danger tabular-nums">
                      {t.dashboard.kpis.overdueBalance}:{' '}
                      {formatCurrencyCents(row.overdueCents, row.currency, locale)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {!hasCrmPayments && (
          <p className="text-[12px] text-text-muted">{t.dashboard.financialProNote}</p>
        )}
      </div>

      {/* Main Chart + Recent Funnels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 min-w-0">
          <DashboardTrendChart series={metrics.series} currency={primaryTotals.currency} />
        </div>

        <div className="lg:col-span-5 surface-card rounded-[var(--radius-panel)] p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-semibold text-text-primary">
              {t.dashboard.recentFunnelsTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('funnels')}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-text-primary hover:opacity-75 cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.dashboard.viewAll}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {metrics.recentFunnels.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 py-8 text-center">
              <p className="text-[14px] text-text-secondary">{t.dashboard.noFunnelsEmpty}</p>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('funnels')}>
                {t.dashboard.openFunnelsAction}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {metrics.recentFunnels.slice(0, 5).map((funnel) => (
                <button
                  key={funnel.id}
                  type="button"
                  onClick={() => onNavigate('funnels')}
                  className="py-3.5 flex items-center justify-between gap-3 text-left hover:bg-state-hover -mx-2 px-2 rounded-[var(--radius-control)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-14 rounded-[var(--radius-control)] bg-surface-panel surface-ring flex items-center justify-center shrink-0">
                      <Filter className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span className="text-[14px] font-semibold text-text-primary truncate">
                        {funnel.name}
                      </span>
                      <span className="text-[12px] text-text-secondary tabular-nums truncate">
                        {formatMessage(t.dashboard.funnelLeadsSub, { count: funnel.leads })} ·{' '}
                        {formatMessage(t.dashboard.funnelPagesSub, {
                          published: funnel.publishedPagesCount,
                          total: funnel.pagesCount,
                        })}
                      </span>
                    </div>
                  </div>
                  {statusPill(funnel.status)}
                </button>
              ))}
            </div>
          )}

          {/* Compact Card & Forms stats footer */}
          <div className="mt-auto pt-4 border-t border-border-subtle flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-text-secondary">
              {t.dashboard.cardAndFormsTitle}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
              <div className="rounded-[var(--radius-control)] bg-surface-panel px-2.5 py-2">
                <span className="text-text-secondary block">{t.dashboard.kpis.cardViews}</span>
                <span className="text-[15px] font-semibold text-text-primary tabular-nums">
                  {metrics.cardViews}
                </span>
              </div>
              <div className="rounded-[var(--radius-control)] bg-surface-panel px-2.5 py-2">
                <span className="text-text-secondary block">{t.dashboard.kpis.cardCtr}</span>
                <span className="text-[15px] font-semibold text-text-primary tabular-nums">
                  {metrics.cardCtr}%
                </span>
              </div>
              <div className="rounded-[var(--radius-control)] bg-surface-panel px-2.5 py-2">
                <span className="text-text-secondary block">{t.dashboard.kpis.formSubmits}</span>
                <span className="text-[15px] font-semibold text-text-primary tabular-nums">
                  {metrics.formSubmits}
                </span>
              </div>
              <div className="rounded-[var(--radius-control)] bg-surface-panel px-2.5 py-2">
                <span className="text-text-secondary block">
                  {t.dashboard.kpis.qualificationRate}
                </span>
                <span className="text-[15px] font-semibold text-text-primary tabular-nums">
                  {metrics.qualificationRate}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Upcoming Appointments, Recent Activity, Pending Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold text-text-primary">
              {t.dashboard.upcomingTitle}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-[12px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer whitespace-nowrap"
            >
              {t.dashboard.openCalendarAction}
            </button>
          </div>
          {metrics.upcomingAppointments.length === 0 ? (
            <p className="text-[13px] text-text-secondary py-6 text-center">
              {t.dashboard.upcomingEmpty}
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {metrics.upcomingAppointments.map((appt) => (
                <div key={appt.id} className="py-3 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-text-primary truncate">
                      {appt.contactName}
                    </span>
                    <span className="text-[12px] text-success font-medium whitespace-nowrap">
                      {t.dashboard.appointmentStatus[appt.status]}
                    </span>
                  </div>
                  <span className="text-[12px] text-text-secondary truncate">{appt.typeName}</span>
                  <span className="text-[12px] text-text-muted tabular-nums">
                    {formatDateTime(appt.startsAt, locale, tz)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold text-text-primary">
              {t.dashboard.activityTitle}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="text-[12px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer whitespace-nowrap"
            >
              {t.dashboard.openCrmAction}
            </button>
          </div>
          {metrics.recentActivity.length === 0 ? (
            <p className="text-[13px] text-text-secondary py-6 text-center">
              {t.dashboard.activityEmpty}
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {metrics.recentActivity.map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex flex-col">
                    <span className="text-[13px] font-semibold text-text-primary truncate">
                      {eventLabel(act.type)}
                    </span>
                    <span className="text-[12px] text-text-secondary truncate">
                      {act.contactName}
                      {act.source ? ` · ${act.source}` : ''}
                    </span>
                  </div>
                  <span className="text-[12px] text-text-muted tabular-nums whitespace-nowrap shrink-0">
                    {formatDateTime(act.occurredAt, locale, tz)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-3">
          <h3 className="text-[16px] font-semibold text-text-primary flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
            {t.dashboard.tasksTitle}
          </h3>
          {metrics.pendingTasks.length === 0 ? (
            <p className="text-[13px] text-text-secondary py-6 text-center">
              {t.dashboard.tasksEmpty}
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {metrics.pendingTasks.map((task) => (
                <div key={task.id} className="py-2.5 flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold text-text-primary truncate">
                    {task.title}
                  </span>
                  <span className="text-[12px] text-text-secondary truncate">
                    {task.contactName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sources & UTM table (44px rows, Anexo B §6.5) */}
      <div className="surface-card rounded-[var(--radius-panel)] p-5 sm:p-6 flex flex-col gap-4">
        <h2 className="text-[18px] font-semibold text-text-primary">{t.dashboard.sourcesTitle}</h2>
        {metrics.sources.length === 0 ? (
          <p className="text-[14px] text-text-secondary py-4">{t.dashboard.sourcesEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle text-[12px] font-semibold text-text-secondary">
                  <th className="py-2.5 pr-4">{t.dashboard.sourcesColSource}</th>
                  <th className="py-2.5 px-4 text-right">{t.dashboard.sourcesColVisitors}</th>
                  <th className="py-2.5 px-4 text-right">{t.dashboard.sourcesColLeads}</th>
                  <th className="py-2.5 pl-4 text-right">{t.dashboard.sourcesColConv}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.sources.map((src) => (
                  <tr
                    key={src.source}
                    className="h-11 border-b border-border-subtle last:border-b-0 hover:bg-state-hover transition-colors text-[14px]"
                  >
                    <td className="pr-4 font-medium text-text-primary">{src.source}</td>
                    <td className="px-4 text-right text-text-secondary tabular-nums">
                      {src.visitors}
                    </td>
                    <td className="px-4 text-right font-semibold text-text-primary tabular-nums">
                      {src.leads}
                    </td>
                    <td className="pl-4 text-right text-text-secondary tabular-nums">
                      {src.conversionRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
