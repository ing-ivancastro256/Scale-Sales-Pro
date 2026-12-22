'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Check,
  Download,
  Edit3,
  Eye,
  LifeBuoy,
  Lock,
  Minus,
  Search,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { formatCurrencyCents, formatMessage } from '@/i18n';
import {
  buildAuditLogCsv,
  computeSaasMetrics,
  formatUtcDateTime,
} from '@/domain/super-admin';
import { formatShortUtcDate } from '@/domain/billing';
import {
  changeOrganizationPlanAdmin,
  ensureSuperAdminDemoData,
  loadSuperAdminDataset,
  logExceptionalSupportAccess,
  updateOrganizationStatusAdmin,
  updatePlanEntitlementAdmin,
  type SuperAdminDataset,
} from '@/services/super-admin';
import type { EntitlementKey, Organization, PlanEntitlement, Subscription } from '@/types/database';
import { cn } from '@/lib/utils';

type AdminTab = 'overview' | 'organizations' | 'plans' | 'billing' | 'audit';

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

function triggerCsvDownload(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type ModalState =
  | { kind: 'status'; org: Organization; nextStatus: 'active' | 'suspended' }
  | { kind: 'plan'; org: Organization; nextPlanId: string }
  | { kind: 'entitlement'; entitlement: PlanEntitlement; planName: string; isNumeric: boolean; valInt: string; isUnlimited: boolean; valBool: boolean }
  | { kind: 'support'; org: Organization }
  | null;

export function SuperAdminView({
  onDataChanged,
}: {
  onDataChanged: () => Promise<void>;
}) {
  const {
    session,
    locale,
    t,
    plans,
    planPrices,
    planOffers,
    allEntitlements,
    refreshSession,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [dataset, setDataset] = useState<SuperAdminDataset>({
    organizations: [],
    subscriptions: [],
    payments: [],
    members: [],
    profiles: [],
    platformAdmins: [],
    contactsMeta: [],
    webhookEvents: [],
    auditLogs: [],
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Filters
  const [orgSearch, setOrgSearch] = useState('');
  const [orgPlanFilter, setOrgPlanFilter] = useState('all');
  const [orgStatusFilter, setOrgStatusFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  // Action modal with mandatory audit reason
  const [modal, setModal] = useState<ModalState>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  const reloadAdmin = useCallback(async () => {
    const next = await loadSuperAdminDataset();
    setDataset(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await ensureSuperAdminDemoData(plans, planPrices, planOffers);
      const next = await loadSuperAdminDataset();
      if (!active) return;
      setDataset(next);
      setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [plans, planPrices, planOffers]);

  const planById = useMemo(() => new Map(plans.map((p) => [p.id, p])), [plans]);
  const orgById = useMemo(
    () => new Map(dataset.organizations.map((o) => [o.id, o])),
    [dataset.organizations],
  );

  const latestSubByOrg = useMemo(() => {
    const map = new Map<string, Subscription>();
    for (const sub of dataset.subscriptions) {
      const existing = map.get(sub.organization_id);
      if (!existing || sub.updated_at.localeCompare(existing.updated_at) > 0) {
        map.set(sub.organization_id, sub);
      }
    }
    return map;
  }, [dataset.subscriptions]);

  const contactCountsByOrg = useMemo(() => {
    const map = new Map<string, { total: number; locked: number }>();
    for (const row of dataset.contactsMeta) {
      const current = map.get(row.organization_id) ?? { total: 0, locked: 0 };
      current.total += 1;
      if (row.is_locked_by_plan) current.locked += 1;
      map.set(row.organization_id, current);
    }
    return map;
  }, [dataset.contactsMeta]);

  const metrics = useMemo(
    () =>
      computeSaasMetrics({
        organizations: dataset.organizations,
        subscriptions: dataset.subscriptions,
        payments: dataset.payments,
        plans,
        planPrices,
        planOffers,
        locale,
      }),
    [dataset.organizations, dataset.subscriptions, dataset.payments, plans, planPrices, planOffers, locale],
  );

  const filteredOrgs = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    return dataset.organizations.filter((org) => {
      if (orgPlanFilter !== 'all' && org.plan_id !== orgPlanFilter) return false;
      if (orgStatusFilter !== 'all' && org.status !== orgStatusFilter) return false;
      if (q && !org.name.toLowerCase().includes(q) && !org.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dataset.organizations, orgSearch, orgPlanFilter, orgStatusFilter]);

  const uniqueAuditActions = useMemo(() => {
    const set = new Set<string>();
    for (const row of dataset.auditLogs) set.add(row.action);
    return Array.from(set).sort();
  }, [dataset.auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    if (auditActionFilter === 'all') return dataset.auditLogs;
    return dataset.auditLogs.filter((l) => l.action === auditActionFilter);
  }, [dataset.auditLogs, auditActionFilter]);

  const openModal = (next: ModalState) => {
    setModal(next);
    setReason('');
    setReasonError(null);
  };

  const handleConfirmModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    if (reason.trim().length < 5) {
      setReasonError(t.superAdmin.modal.reasonRequired);
      return;
    }

    setBusy(true);
    try {
      const actorUserId = session?.user.id ?? null;

      if (modal.kind === 'status') {
        await updateOrganizationStatusAdmin({
          org: modal.org,
          nextStatus: modal.nextStatus,
          reason,
          actorUserId,
        });
        await Promise.all([reloadAdmin(), refreshSession(), onDataChanged()]);
        pushToast(t.superAdmin.toasts.statusUpdated, 'success');
      } else if (modal.kind === 'plan') {
        const targetPlan = planById.get(modal.nextPlanId);
        if (!targetPlan) return;
        const lockChanges = await changeOrganizationPlanAdmin({
          org: modal.org,
          targetPlan,
          existingSubscription: latestSubByOrg.get(modal.org.id) ?? null,
          allEntitlements,
          reason,
          actorUserId,
        });
        await Promise.all([reloadAdmin(), refreshSession(), onDataChanged()]);
        pushToast(
          formatMessage(t.superAdmin.toasts.planUpdated, { count: lockChanges }),
          'success',
        );
      } else if (modal.kind === 'entitlement') {
        const parsedInt = modal.isNumeric
          ? modal.isUnlimited
            ? null
            : Math.max(0, Number.parseInt(modal.valInt, 10) || 0)
          : modal.entitlement.value_int;
        await updatePlanEntitlementAdmin({
          entitlement: modal.entitlement,
          updates: {
            value_int: parsedInt,
            is_unlimited: modal.isNumeric ? modal.isUnlimited : false,
            value_bool: modal.isNumeric ? modal.entitlement.value_bool : modal.valBool,
          },
          reason,
          actorUserId,
        });
        await Promise.all([reloadAdmin(), refreshSession(), onDataChanged()]);
        pushToast(t.superAdmin.toasts.entitlementUpdated, 'success');
      } else if (modal.kind === 'support') {
        await logExceptionalSupportAccess({
          org: modal.org,
          reason,
          actorUserId,
        });
        await reloadAdmin();
        pushToast(t.superAdmin.toasts.supportLogged, 'success');
      }

      setModal(null);
    } finally {
      setBusy(false);
    }
  };

  const handleExportAudit = () => {
    const csv = buildAuditLogCsv(filteredAuditLogs);
    triggerCsvDownload(`ssp-audit-log-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    pushToast(t.superAdmin.toasts.csvExported, 'success');
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: t.superAdmin.tabs.overview },
    { id: 'organizations', label: t.superAdmin.tabs.organizations },
    { id: 'plans', label: t.superAdmin.tabs.plans },
    { id: 'billing', label: t.superAdmin.tabs.billing },
    { id: 'audit', label: t.superAdmin.tabs.audit },
  ];

  const getAuditActionLabel = (action: string): string => {
    const map = t.superAdmin.audit.actionsLabel as Record<string, string>;
    return map[action] ?? action;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <Shield className="h-6 w-6 text-text-primary shrink-0" strokeWidth={1.75} />
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
              {t.superAdmin.title}
            </h1>
            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary whitespace-nowrap">
              {t.superAdmin.demoBadge}
            </span>
          </div>
          <p className="text-[14px] text-text-secondary">{t.superAdmin.subtitle}</p>
        </div>
      </div>

      {/* Security & Privacy Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12px] text-text-secondary">
          <ShieldAlert className="h-4 w-4 text-text-muted shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>{t.superAdmin.securityNotice}</span>
        </div>
        <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12px] text-text-secondary">
          <Lock className="h-4 w-4 text-text-muted shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>{t.superAdmin.privacyNotice}</span>
        </div>
      </div>

      {/* Underline tabs */}
      <div className="flex items-center gap-6 border-b border-border-subtle overflow-x-auto">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'pb-3 text-[14px] font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 cursor-pointer',
                active
                  ? 'border-accent text-text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <KpiCard
                  label={t.superAdmin.kpis.mrr}
                  value={formatCurrencyCents(metrics.mrrCents, 'USD', locale)}
                  hint={`${t.superAdmin.kpis.arr}: ${formatCurrencyCents(metrics.arrCents, 'USD', locale)}`}
                />
                <KpiCard
                  label={t.superAdmin.kpis.activeOrgs}
                  value={String(metrics.activeOrgs)}
                  hint={formatMessage(t.superAdmin.kpis.activeOrgsHint, {
                    suspended: metrics.suspendedOrgs,
                    free: metrics.freeOrgs,
                    paid: metrics.paidOrgs,
                  })}
                />
                <KpiCard
                  label={t.superAdmin.kpis.newSignups}
                  value={String(metrics.newSignups30d)}
                  hint={formatMessage(t.superAdmin.kpis.renewalsHint, {
                    count: metrics.renewals30d,
                  })}
                />
                <KpiCard
                  label={t.superAdmin.kpis.churn}
                  value={`${metrics.churnRatePercent.toFixed(1)}%`}
                  hint={formatMessage(t.superAdmin.kpis.churnHint, {
                    count: metrics.churned30d,
                    pastDue: metrics.pastDueSubs,
                  })}
                />
                <KpiCard
                  label={t.superAdmin.kpis.conversion}
                  value={`${metrics.freeToPaidPercent.toFixed(1)}%`}
                  hint={formatMessage(t.superAdmin.kpis.conversionHint, {
                    amount: formatCurrencyCents(metrics.totalCollected30dCents, 'USD', locale),
                  })}
                />
                <KpiCard
                  label={t.superAdmin.kpis.arr}
                  value={formatCurrencyCents(metrics.arrCents, 'USD', locale)}
                  hint={`${metrics.totalOrgs} ${t.superAdmin.tabs.organizations.toLowerCase()}`}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[16px] font-semibold text-text-primary">
                      {t.superAdmin.charts.revenueTitle}
                    </h2>
                    <p className="text-[12px] text-text-secondary">
                      {t.superAdmin.charts.revenueSubtitle}
                    </p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={metrics.monthlyRevenueSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                        <XAxis
                          dataKey="label"
                          stroke="var(--text-muted)"
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="var(--text-muted)"
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v: number) => `$${v}`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--surface-elevated)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenueUsd"
                          name={t.superAdmin.charts.revenueSeries}
                          stroke="var(--chart-3)"
                          fill="var(--chart-3)"
                          fillOpacity={0.14}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[16px] font-semibold text-text-primary">
                      {t.superAdmin.charts.planDistTitle}
                    </h2>
                    <p className="text-[12px] text-text-secondary">
                      {t.superAdmin.charts.planDistSubtitle}
                    </p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metrics.planDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                        <XAxis
                          dataKey="name"
                          stroke="var(--text-muted)"
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          stroke="var(--text-muted)"
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--surface-elevated)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="orgs"
                          name={t.superAdmin.charts.orgsSeries}
                          fill="var(--chart-1)"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ORGANIZATIONS */}
          {tab === 'organizations' && (
            <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative">
                  <Search
                    className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <TextInput
                    value={orgSearch}
                    placeholder={t.superAdmin.orgs.searchPlaceholder}
                    onChange={(e) => setOrgSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <SelectInput
                  value={orgPlanFilter}
                  onChange={(e) => setOrgPlanFilter(e.target.value)}
                >
                  <option value="all">{t.superAdmin.orgs.filterAllPlans}</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectInput>
                <SelectInput
                  value={orgStatusFilter}
                  onChange={(e) => setOrgStatusFilter(e.target.value)}
                >
                  <option value="all">{t.superAdmin.orgs.filterAllStatuses}</option>
                  <option value="active">{t.superAdmin.orgs.statusActive}</option>
                  <option value="suspended">{t.superAdmin.orgs.statusSuspended}</option>
                </SelectInput>
              </div>

              {filteredOrgs.length === 0 ? (
                <p className="text-[13px] text-text-muted py-6 text-center bg-surface-panel rounded-[var(--radius-card)]">
                  {t.superAdmin.orgs.empty}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle text-text-muted">
                        <th className="py-2.5 pr-4 font-semibold">
                          {t.superAdmin.orgs.columns.organization}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.orgs.columns.plan}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.orgs.columns.status}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.orgs.columns.subscription}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.orgs.columns.contacts}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.orgs.columns.createdAt}
                        </th>
                        <th className="py-2.5 pl-3 font-semibold text-right">
                          {t.superAdmin.orgs.columns.actions}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrgs.map((org) => {
                        const plan = planById.get(org.plan_id);
                        const sub = latestSubByOrg.get(org.id);
                        const counts = contactCountsByOrg.get(org.id) ?? { total: 0, locked: 0 };
                        return (
                          <tr
                            key={org.id}
                            className="border-b border-border-subtle last:border-b-0"
                          >
                            <td className="py-3 pr-4">
                              <div className="flex flex-col">
                                <span className="font-semibold text-text-primary">{org.name}</span>
                                <span className="text-[12px] font-mono text-text-muted">
                                  {org.slug}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[12px] font-semibold text-text-primary">
                                {plan?.name ?? 'FREE'}
                              </span>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={cn(
                                  'font-semibold',
                                  org.status === 'active' ? 'text-success' : 'text-danger',
                                )}
                              >
                                {org.status === 'active'
                                  ? t.superAdmin.orgs.statusActive
                                  : t.superAdmin.orgs.statusSuspended}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-text-secondary whitespace-nowrap">
                              {sub ? t.billing.statuses[sub.status] : '—'}
                            </td>
                            <td className="py-3 px-3 text-text-secondary tabular-nums whitespace-nowrap">
                              {formatMessage(t.superAdmin.orgs.contactsMeta, {
                                total: counts.total,
                                locked: counts.locked,
                              })}
                            </td>
                            <td className="py-3 px-3 text-text-secondary tabular-nums whitespace-nowrap">
                              {formatShortUtcDate(org.created_at, locale)}
                            </td>
                            <td className="py-3 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    openModal({
                                      kind: 'plan',
                                      org,
                                      nextPlanId: org.plan_id,
                                    })
                                  }
                                >
                                  {t.superAdmin.orgs.changePlan}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    openModal({
                                      kind: 'status',
                                      org,
                                      nextStatus: org.status === 'active' ? 'suspended' : 'active',
                                    })
                                  }
                                >
                                  {org.status === 'active'
                                    ? t.superAdmin.orgs.suspend
                                    : t.superAdmin.orgs.reactivate}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => openModal({ kind: 'support', org })}
                                  aria-label={t.superAdmin.orgs.supportLog}
                                >
                                  <LifeBuoy className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: EDITABLE PLAN_ENTITLEMENTS */}
          {tab === 'plans' && (
            <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {t.superAdmin.plans.heading}
                </h2>
                <p className="text-[13px] text-text-secondary">{t.superAdmin.plans.desc}</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-text-muted">
                      <th className="py-2.5 pr-4 font-semibold">Key</th>
                      {plans.map((p) => (
                        <th key={p.id} className="py-2.5 px-3 font-semibold">
                          {p.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-surface-panel">
                      <td
                        colSpan={plans.length + 1}
                        className="py-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted"
                      >
                        {t.superAdmin.plans.limitsGroup}
                      </td>
                    </tr>
                    {NUMERIC_LIMIT_KEYS.map((key) => (
                      <tr key={key} className="border-b border-border-subtle">
                        <td className="py-3 pr-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-text-primary">
                              {t.settings.plan.keys[key]}
                            </span>
                            <span className="text-[11px] font-mono text-text-muted">{key}</span>
                          </div>
                        </td>
                        {plans.map((p) => {
                          const ent = allEntitlements.find(
                            (e) => e.plan_id === p.id && e.key === key,
                          );
                          return (
                            <td key={p.id} className="py-3 px-3 whitespace-nowrap">
                              {ent ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModal({
                                      kind: 'entitlement',
                                      entitlement: ent,
                                      planName: p.name,
                                      isNumeric: true,
                                      valInt: String(ent.value_int ?? 0),
                                      isUnlimited: ent.is_unlimited,
                                      valBool: Boolean(ent.value_bool),
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel hover:border-border-strong px-2.5 py-1 text-[13px] font-semibold text-text-primary tabular-nums cursor-pointer"
                                >
                                  <span>
                                    {ent.is_unlimited
                                      ? t.superAdmin.plans.unlimitedLabel
                                      : (ent.value_int ?? 0)}
                                  </span>
                                  <Edit3 className="h-3 w-3 text-text-muted" strokeWidth={1.75} />
                                </button>
                              ) : (
                                '—'
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}

                    <tr className="bg-surface-panel">
                      <td
                        colSpan={plans.length + 1}
                        className="py-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted"
                      >
                        {t.superAdmin.plans.featuresGroup}
                      </td>
                    </tr>
                    {FEATURE_KEYS.map((key) => (
                      <tr
                        key={key}
                        className="border-b border-border-subtle last:border-b-0"
                      >
                        <td className="py-3 pr-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-text-primary">
                              {t.settings.plan.keys[key]}
                            </span>
                            <span className="text-[11px] font-mono text-text-muted">{key}</span>
                          </div>
                        </td>
                        {plans.map((p) => {
                          const ent = allEntitlements.find(
                            (e) => e.plan_id === p.id && e.key === key,
                          );
                          const enabled = Boolean(ent?.value_bool);
                          return (
                            <td key={p.id} className="py-3 px-3 whitespace-nowrap">
                              {ent ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openModal({
                                      kind: 'entitlement',
                                      entitlement: ent,
                                      planName: p.name,
                                      isNumeric: false,
                                      valInt: String(ent.value_int ?? 0),
                                      isUnlimited: ent.is_unlimited,
                                      valBool: enabled,
                                    })
                                  }
                                  className={cn(
                                    'inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-border-subtle px-2.5 py-1 text-[12px] font-semibold cursor-pointer hover:border-border-strong',
                                    enabled
                                      ? 'bg-success/10 text-success'
                                      : 'bg-surface-panel text-text-muted',
                                  )}
                                >
                                  {enabled ? (
                                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                  ) : (
                                    <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  )}
                                  <span>
                                    {enabled
                                      ? t.superAdmin.plans.enabledLabel
                                      : t.superAdmin.plans.disabledLabel}
                                  </span>
                                </button>
                              ) : (
                                '—'
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: GLOBAL SUBSCRIPTIONS & PAYMENTS */}
          {tab === 'billing' && (
            <div className="flex flex-col gap-6">
              <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {t.superAdmin.billingTab.subsHeading}
                </h2>
                {dataset.subscriptions.length === 0 ? (
                  <p className="text-[13px] text-text-muted">{t.superAdmin.billingTab.empty}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-border-subtle text-text-muted">
                          <th className="py-2 pr-4 font-semibold">
                            {t.superAdmin.billingTab.columns.org}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.plan}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.status}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.interval}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.provider}
                          </th>
                          <th className="py-2 pl-3 font-semibold">
                            {t.superAdmin.billingTab.columns.externalId}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataset.subscriptions.map((sub) => (
                          <tr
                            key={sub.id}
                            className="border-b border-border-subtle last:border-b-0"
                          >
                            <td className="py-2.5 pr-4 font-medium text-text-primary">
                              {orgById.get(sub.organization_id)?.name ?? sub.organization_id}
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {planById.get(sub.plan_id)?.name ?? '—'}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-text-primary">
                              {t.billing.statuses[sub.status]}
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {sub.billing_interval === 'year'
                                ? t.billing.intervalYear
                                : t.billing.intervalMonth}
                            </td>
                            <td className="py-2.5 px-3 text-text-secondary">
                              {t.billing.providers[sub.payment_provider]}
                            </td>
                            <td className="py-2.5 pl-3 font-mono text-[12px] text-text-muted">
                              {sub.external_subscription_id ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-semibold text-text-primary">
                    {t.superAdmin.billingTab.paymentsHeading}
                  </h2>
                  <span className="text-[12px] text-text-muted">
                    {formatMessage(t.superAdmin.billingTab.webhookCount, {
                      count: dataset.webhookEvents.length,
                    })}
                  </span>
                </div>
                {dataset.payments.length === 0 ? (
                  <p className="text-[13px] text-text-muted">{t.superAdmin.billingTab.empty}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-border-subtle text-text-muted">
                          <th className="py-2 pr-4 font-semibold">
                            {t.superAdmin.billingTab.columns.date}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.org}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.amount}
                          </th>
                          <th className="py-2 px-3 font-semibold">
                            {t.superAdmin.billingTab.columns.status}
                          </th>
                          <th className="py-2 pl-3 font-semibold">
                            {t.superAdmin.billingTab.columns.externalId}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataset.payments.map((pay) => (
                          <tr
                            key={pay.id}
                            className="border-b border-border-subtle last:border-b-0"
                          >
                            <td className="py-2.5 pr-4 text-text-secondary tabular-nums whitespace-nowrap">
                              {formatShortUtcDate(pay.paid_at ?? pay.created_at, locale)}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-text-primary">
                              {orgById.get(pay.organization_id)?.name ?? pay.organization_id}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-text-primary tabular-nums whitespace-nowrap">
                              {formatCurrencyCents(pay.amount_cents, pay.currency, locale)}
                            </td>
                            <td
                              className={cn(
                                'py-2.5 px-3 font-semibold whitespace-nowrap',
                                pay.status === 'paid'
                                  ? 'text-success'
                                  : pay.status === 'refunded'
                                    ? 'warning-readable'
                                    : 'text-danger',
                              )}
                            >
                              {t.billing.paymentStatuses[pay.status]}
                            </td>
                            <td className="py-2.5 pl-3 font-mono text-[12px] text-text-muted whitespace-nowrap">
                              {pay.external_payment_id}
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

          {/* TAB 5: AUDIT LOG */}
          {tab === 'audit' && (
            <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className="text-[18px] font-semibold text-text-primary">
                    {t.superAdmin.audit.heading}
                  </h2>
                  <p className="text-[13px] text-text-secondary">{t.superAdmin.audit.desc}</p>
                </div>
                <div className="flex items-center gap-2">
                  <SelectInput
                    value={auditActionFilter}
                    onChange={(e) => setAuditActionFilter(e.target.value)}
                    className="min-w-[200px]"
                  >
                    <option value="all">{t.superAdmin.audit.filterAll}</option>
                    {uniqueAuditActions.map((act) => (
                      <option key={act} value={act}>
                        {getAuditActionLabel(act)}
                      </option>
                    ))}
                  </SelectInput>
                  <Button
                    variant="secondary"
                    disabled={filteredAuditLogs.length === 0}
                    onClick={handleExportAudit}
                  >
                    <Download className="h-4 w-4" strokeWidth={1.75} />
                    {t.superAdmin.audit.exportCsv}
                  </Button>
                </div>
              </div>

              {filteredAuditLogs.length === 0 ? (
                <p className="text-[13px] text-text-muted py-6 text-center bg-surface-panel rounded-[var(--radius-card)]">
                  {t.superAdmin.audit.empty}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle text-text-muted">
                        <th className="py-2.5 pr-4 font-semibold">
                          {t.superAdmin.audit.columns.date}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.audit.columns.action}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.audit.columns.org}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t.superAdmin.audit.columns.reason}
                        </th>
                        <th className="py-2.5 pl-3 font-semibold text-right">
                          {t.superAdmin.audit.columns.details}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAuditLogs.map((log) => {
                        const expanded = expandedAuditId === log.id;
                        const reasonText =
                          typeof log.after?.reason === 'string' ? log.after.reason : '—';
                        return (
                          <React.Fragment key={log.id}>
                            <tr className="border-b border-border-subtle last:border-b-0">
                              <td className="py-3 pr-4 text-text-secondary tabular-nums whitespace-nowrap">
                                {formatUtcDateTime(log.created_at, locale)}
                              </td>
                              <td className="py-3 px-3 font-semibold text-text-primary whitespace-nowrap">
                                {getAuditActionLabel(log.action)}
                              </td>
                              <td className="py-3 px-3 text-text-secondary whitespace-nowrap">
                                {log.organization_id
                                  ? (orgById.get(log.organization_id)?.name ?? log.organization_id)
                                  : 'Global'}
                              </td>
                              <td className="py-3 px-3 text-text-secondary max-w-xs truncate">
                                {reasonText}
                              </td>
                              <td className="py-3 pl-3 text-right whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setExpandedAuditId(expanded ? null : log.id)}
                                >
                                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  {expanded
                                    ? t.superAdmin.audit.hideDiff
                                    : t.superAdmin.audit.viewDiff}
                                </Button>
                              </td>
                            </tr>
                            {expanded && (
                              <tr className="bg-surface-panel border-b border-border-subtle">
                                <td colSpan={5} className="p-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
                                    <div className="flex flex-col gap-1">
                                      <span className="font-semibold text-text-secondary">
                                        {t.superAdmin.audit.beforeLabel}
                                      </span>
                                      <pre className="rounded-[var(--radius-control)] bg-surface-card border border-border-subtle p-3 overflow-x-auto font-mono text-text-primary">
                                        {JSON.stringify(log.before ?? {}, null, 2)}
                                      </pre>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                      <span className="font-semibold text-text-secondary">
                                        {t.superAdmin.audit.afterLabel}
                                      </span>
                                      <pre className="rounded-[var(--radius-control)] bg-surface-card border border-border-subtle p-3 overflow-x-auto font-mono text-text-primary">
                                        {JSON.stringify(log.after ?? {}, null, 2)}
                                      </pre>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <p className="text-[13px] text-text-muted">{t.superAdmin.nextBlockNote}</p>

      {/* Audited Action Modal */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void handleConfirmModal(e)}
            className="surface-elevated-panel rounded-[var(--radius-panel)] w-full max-w-md p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-[17px] font-semibold text-text-primary">
                {modal.kind === 'status' &&
                  (modal.nextStatus === 'suspended'
                    ? t.superAdmin.modal.suspendTitle
                    : t.superAdmin.modal.reactivateTitle)}
                {modal.kind === 'plan' &&
                  formatMessage(t.superAdmin.modal.planTitle, { name: modal.org.name })}
                {modal.kind === 'entitlement' &&
                  formatMessage(t.superAdmin.modal.entitlementTitle, {
                    key: modal.entitlement.key,
                    plan: modal.planName,
                  })}
                {modal.kind === 'support' && t.superAdmin.modal.supportTitle}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-text-muted hover:text-text-primary p-1 rounded-[var(--radius-control)] cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="h-4.5 w-4.5" strokeWidth={1.75} />
              </button>
            </div>

            {modal.kind === 'status' && (
              <p className="text-[13px] text-text-secondary">
                {formatMessage(t.superAdmin.modal.statusConfirmBody, {
                  name: modal.org.name,
                  status:
                    modal.nextStatus === 'active'
                      ? t.superAdmin.orgs.statusActive
                      : t.superAdmin.orgs.statusSuspended,
                })}
              </p>
            )}

            {modal.kind === 'plan' && (
              <div className="flex flex-col gap-3">
                <p className="text-[13px] text-text-secondary">{t.superAdmin.modal.planBody}</p>
                <Field label={t.superAdmin.modal.planLabel} htmlFor="admin-plan-select">
                  <SelectInput
                    id="admin-plan-select"
                    value={modal.nextPlanId}
                    onChange={(e) =>
                      setModal({ ...modal, nextPlanId: e.target.value })
                    }
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              </div>
            )}

            {modal.kind === 'entitlement' && (
              <div className="flex flex-col gap-3">
                {modal.isNumeric ? (
                  <>
                    <label className="flex items-center gap-2 text-[13px] text-text-primary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={modal.isUnlimited}
                        onChange={(e) =>
                          setModal({ ...modal, isUnlimited: e.target.checked })
                        }
                        className="accent-[var(--color-accent)]"
                      />
                      <span>{t.superAdmin.modal.entitlementUnlimitedLabel}</span>
                    </label>
                    {!modal.isUnlimited && (
                      <Field
                        label={t.superAdmin.modal.entitlementValueLabel}
                        htmlFor="admin-ent-val"
                      >
                        <TextInput
                          id="admin-ent-val"
                          type="number"
                          min={0}
                          value={modal.valInt}
                          onChange={(e) =>
                            setModal({ ...modal, valInt: e.target.value })
                          }
                        />
                      </Field>
                    )}
                  </>
                ) : (
                  <label className="flex items-center gap-2 text-[13px] text-text-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={modal.valBool}
                      onChange={(e) =>
                        setModal({ ...modal, valBool: e.target.checked })
                      }
                      className="accent-[var(--color-accent)]"
                    />
                    <span>{t.superAdmin.modal.entitlementBoolLabel}</span>
                  </label>
                )}
              </div>
            )}

            {modal.kind === 'support' && (
              <p className="text-[13px] text-text-secondary">
                {formatMessage(t.superAdmin.modal.supportBody, { name: modal.org.name })}
              </p>
            )}

            <Field
              label={t.superAdmin.modal.reasonLabel}
              htmlFor="admin-audit-reason"
              error={reasonError ?? undefined}
            >
              <TextInput
                id="admin-audit-reason"
                value={reason}
                placeholder={t.superAdmin.modal.reasonPlaceholder}
                hasError={Boolean(reasonError)}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError(null);
                }}
              />
            </Field>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
              <Button variant="secondary" type="button" onClick={() => setModal(null)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" loading={busy}>
                {t.superAdmin.modal.confirmAction}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-text-muted">{label}</span>
      <span className="text-[26px] font-semibold tracking-tight text-text-primary tabular-nums leading-tight">
        {value}
      </span>
      <span className="text-[12px] text-text-secondary">{hint}</span>
    </div>
  );
}
