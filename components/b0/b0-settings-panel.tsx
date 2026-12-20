'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Minus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { Field, SelectInput, TextInput } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ThemeSwitcher } from '@/components/ui/theme-locale-controls';
import { formatCurrencyCents, formatMessage, type LocaleCode } from '@/i18n';
import { localRepositories } from '@/repositories/local';
import {
  localBackupService,
  triggerJsonDownload,
  type BackupPayload,
} from '@/services/backup';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { slugify } from '@/domain/ids';
import { ALL_TABLE_NAMES } from '@/lib/db/schema';
import type { EntitlementKey, TableName } from '@/types/database';
import { cn } from '@/lib/utils';

export type SettingsTab = 'profile' | 'organization' | 'plan' | 'backup';

const TIMEZONES = [
  'America/Lima',
  'America/Mexico_City',
  'America/Bogota',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/New_York',
  'Europe/Madrid',
  'UTC',
];

const CURRENCIES = ['USD', 'MXN', 'COP', 'PEN', 'CLP', 'ARS', 'EUR'];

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

export function B0SettingsPanel({
  activeTab,
  onTabChange,
  orgCounts,
  onDataChanged,
}: {
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  orgCounts: Record<string, number>;
  onDataChanged: () => Promise<void>;
}) {
  const {
    session,
    t,
    locale,
    plans,
    planPrices,
    planOffers,
    activePlan,
    activeEntitlements,
    allEntitlements,
    updateProfile,
    updateOrganization,
    refreshSession,
    pushToast,
  } = useApp();

  // Profile state
  const [fullName, setFullName] = useState(session?.user.full_name ?? '');
  const [userTz, setUserTz] = useState(session?.user.timezone ?? 'America/Lima');
  const [savingProfile, setSavingProfile] = useState(false);

  // Organization state
  const [orgName, setOrgName] = useState(session?.organization.name ?? '');
  const [orgSlug, setOrgSlug] = useState(session?.organization.slug ?? '');
  const [orgTz, setOrgTz] = useState(session?.organization.default_timezone ?? 'America/Lima');
  const [orgCurrency, setOrgCurrency] = useState(session?.organization.default_currency ?? 'USD');
  const [orgLocale, setOrgLocale] = useState<LocaleCode>(session?.organization.locale ?? 'es');
  const [orgError, setOrgError] = useState<string | null>(null);
  const [savingOrg, setSavingOrg] = useState(false);

  // Backup state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    payload: BackupPayload;
    totalRecords: number;
    fileName: string;
  } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [tableCounts, setTableCounts] = useState<Record<TableName, number> | null>(null);
  const [tableFilter, setTableFilter] = useState<'with_data' | 'all'>('with_data');
  const [tableSearch, setTableSearch] = useState('');

  const fetchTableCounts = useCallback(async () => {
    return localRepositories.system.getAllTableCounts();
  }, []);

  useEffect(() => {
    if (activeTab !== 'backup') return;
    let active = true;
    void fetchTableCounts().then((counts) => {
      if (active) setTableCounts(counts);
    });
    return () => {
      active = false;
    };
  }, [activeTab, fetchTableCounts]);

  const loadTableCounts = useCallback(async () => {
    const counts = await fetchTableCounts();
    setTableCounts(counts);
  }, [fetchTableCounts]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    await updateProfile({ full_name: fullName.trim() || session?.user.full_name, timezone: userTz });
    setSavingProfile(false);
    pushToast(t.settings.profile.saved, 'success');
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgError(null);
    if (!orgName.trim()) {
      setOrgError(t.settings.organization.validationName);
      return;
    }
    const cleanSlug = slugify(orgSlug || orgName);
    setSavingOrg(true);
    await updateOrganization({
      name: orgName.trim(),
      slug: cleanSlug,
      default_timezone: orgTz,
      default_currency: orgCurrency,
      locale: orgLocale,
    });
    setOrgSlug(cleanSlug);
    setSavingOrg(false);
    pushToast(t.settings.organization.saved, 'success');
  };

  const handleExport = async () => {
    setBackupBusy(true);
    try {
      const { payload, totalRecords, filename } = await localBackupService.exportJson();
      triggerJsonDownload(payload, filename);
      pushToast(
        formatMessage(t.settings.backup.exportSuccess, { count: totalRecords }),
        'success',
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = localBackupService.parseAndValidate(text);
    if (!parsed.ok) {
      pushToast(t.settings.backup.importInvalid, 'danger');
      return;
    }
    setPendingImport({
      payload: parsed.payload,
      totalRecords: parsed.totalRecords,
      fileName: file.name,
    });
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBackupBusy(true);
    try {
      const res = await localBackupService.importPayload(pendingImport.payload);
      setPendingImport(null);
      await refreshSession();
      await onDataChanged();
      await loadTableCounts();
      pushToast(
        formatMessage(t.settings.backup.importSuccess, { count: res.totalRecords }),
        'success',
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    setBackupBusy(true);
    try {
      await localBackupService.resetToDemo();
      setConfirmResetOpen(false);
      await refreshSession();
      pushToast(t.settings.backup.resetSuccess, 'success');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleConfirmClear = async () => {
    setBackupBusy(true);
    try {
      await localBackupService.clearToEmpty();
      setConfirmClearOpen(false);
      await refreshSession();
      pushToast(t.settings.backup.cleanSuccess, 'success');
    } finally {
      setBackupBusy(false);
    }
  };

  const filteredTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return ALL_TABLE_NAMES.filter((name) => {
      const count = tableCounts?.[name] ?? 0;
      if (tableFilter === 'with_data' && count === 0) return false;
      if (q && !name.toLowerCase().includes(q)) return false;
      return true;
    }).map((name) => ({ name, count: tableCounts?.[name] ?? 0 }));
  }, [tableCounts, tableFilter, tableSearch]);

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'profile', label: t.settings.tabs.profile },
    { id: 'organization', label: t.settings.tabs.organization },
    { id: 'plan', label: t.settings.tabs.plan },
    { id: 'backup', label: t.settings.tabs.backup },
  ];

  const usedByKey: Partial<Record<EntitlementKey, number>> = {
    max_funnels: orgCounts.funnels ?? 0,
    max_contacts: orgCounts.contacts ?? 0,
    max_pages: orgCounts.funnel_pages ?? 0,
    max_forms: orgCounts.forms ?? 0,
    max_custom_domains: orgCounts.custom_domains ?? 0,
    max_users: orgCounts.members ?? 1,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
          {t.settings.title}
        </h1>
        <p className="text-[14px] text-text-secondary">{t.settings.subtitle}</p>
      </div>

      {/* Tabs with underline style (Anexo B §6.4) */}
      <div className="flex items-center gap-6 border-b border-border-subtle overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'pb-3 text-[14px] font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors duration-150 cursor-pointer',
                active
                  ? 'border-accent text-text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'profile' && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="surface-card rounded-[var(--radius-panel)] p-6 max-w-2xl flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-semibold text-text-primary">
              {t.settings.profile.title}
            </h2>
            <p className="text-[14px] text-text-secondary">{t.settings.profile.description}</p>
          </div>

          <Field label={t.auth.fullName} htmlFor="set-full-name">
            <TextInput
              id="set-full-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>

          <Field
            label={t.auth.email}
            htmlFor="set-email"
            hint={t.settings.profile.emailReadonly}
          >
            <TextInput id="set-email" value={session?.user.email ?? ''} disabled />
          </Field>

          <Field label={t.auth.timezone} htmlFor="set-user-tz">
            <SelectInput
              id="set-user-tz"
              value={userTz}
              onChange={(e) => setUserTz(e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </SelectInput>
          </Field>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-border-subtle">
            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold text-text-primary">{t.theme.label}</span>
              <ThemeSwitcher />
            </div>
            <Button type="submit" loading={savingProfile}>
              {t.common.save}
            </Button>
          </div>
        </form>
      )}

      {activeTab === 'organization' && (
        <form
          onSubmit={(e) => void handleSaveOrg(e)}
          className="surface-card rounded-[var(--radius-panel)] p-6 max-w-2xl flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-[18px] font-semibold text-text-primary">
              {t.settings.organization.title}
            </h2>
            <p className="text-[14px] text-text-secondary">
              {t.settings.organization.description}
            </p>
          </div>

          <Field label={t.settings.organization.name} htmlFor="org-name-edit" error={orgError ?? undefined}>
            <TextInput
              id="org-name-edit"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              hasError={Boolean(orgError)}
            />
          </Field>

          <Field
            label={t.settings.organization.slug}
            htmlFor="org-slug-edit"
            hint={t.settings.organization.slugHint}
          >
            <TextInput
              id="org-slug-edit"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t.locale.label} htmlFor="org-locale-edit">
              <SelectInput
                id="org-locale-edit"
                value={orgLocale}
                onChange={(e) => setOrgLocale(e.target.value as LocaleCode)}
              >
                <option value="es">{t.locale.es}</option>
                <option value="en">{t.locale.en}</option>
              </SelectInput>
            </Field>

            <Field label={t.settings.organization.timezone} htmlFor="org-tz-edit">
              <SelectInput
                id="org-tz-edit"
                value={orgTz}
                onChange={(e) => setOrgTz(e.target.value)}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label={t.settings.organization.currency} htmlFor="org-currency-edit">
              <SelectInput
                id="org-currency-edit"
                value={orgCurrency}
                onChange={(e) => setOrgCurrency(e.target.value)}
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </div>

          <p className="text-[12px] text-text-secondary bg-surface-panel rounded-[var(--radius-control)] px-3 py-2.5 leading-relaxed">
            {t.locale.description} {t.locale.changeNotice}
          </p>

          <div className="flex justify-end pt-2 border-t border-border-subtle">
            <Button type="submit" loading={savingOrg}>
              {t.common.save}
            </Button>
          </div>
        </form>
      )}

      {activeTab === 'plan' && (
        <div className="flex flex-col gap-6">
          {/* Active limits usage */}
          <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {t.settings.plan.title}
                </h2>
                <p className="text-[14px] text-text-secondary">{t.settings.plan.description}</p>
              </div>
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

            <p className="text-[13px] text-text-secondary">
              {t.settings.plan.appointmentsNoLimit}
            </p>
          </div>

          {/* 3-plan matrix from DB */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const isCurrent = activePlan?.id === plan.id;
              const monthly = planPrices.find(
                (p) => p.plan_id === plan.id && p.billing_interval === 'month',
              );
              const annual = planPrices.find(
                (p) => p.plan_id === plan.id && p.billing_interval === 'year',
              );
              const offer = planOffers.find((o) => o.plan_id === plan.id && o.is_active);
              const ents = allEntitlements.filter((e) => e.plan_id === plan.id);

              return (
                <div
                  key={plan.id}
                  className={cn(
                    'rounded-[var(--radius-panel)] p-6 flex flex-col gap-5',
                    plan.code === 'pro'
                      ? 'surface-card ring-1 ring-accent'
                      : 'surface-card',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-[18px] font-semibold text-text-primary">{plan.name}</h3>
                      <p className="text-[24px] font-semibold text-text-primary tabular-nums">
                        {monthly
                          ? formatCurrencyCents(monthly.amount_cents, monthly.currency, locale)
                          : t.settings.plan.freePrice}
                      </p>
                      {annual && (
                        <p className="text-[12px] text-text-secondary tabular-nums">
                          {formatCurrencyCents(annual.amount_cents, annual.currency, locale)} /{' '}
                          {locale === 'es' ? 'año' : 'yr'}
                        </p>
                      )}
                    </div>
                    {isCurrent && (
                      <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[12px] font-semibold text-text-primary">
                        {t.settings.plan.currentBadge}
                      </span>
                    )}
                  </div>

                  {offer && (
                    <p className="text-[12px] text-text-secondary bg-surface-panel rounded-[var(--radius-control)] px-3 py-2 leading-relaxed">
                      {t.settings.plan.activationOffer}
                    </p>
                  )}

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

          <p className="text-[13px] text-text-muted">{t.settings.plan.billingNote}</p>
        </div>
      )}

      {activeTab === 'backup' && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-2">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {t.settings.backup.title}
                </h2>
                <p className="text-[14px] text-text-secondary leading-relaxed">
                  {t.settings.backup.description}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button loading={backupBusy} onClick={() => void handleExport()}>
                  <Download className="h-4 w-4" strokeWidth={1.5} />
                  {t.settings.backup.exportButton}
                </Button>
                <Button
                  variant="secondary"
                  disabled={backupBusy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" strokeWidth={1.5} />
                  {t.settings.backup.importButton}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => void handleFileSelected(e)}
                />
              </div>
            </div>

            <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h3 className="text-[15px] font-semibold text-text-primary">
                    {t.settings.backup.resetTitle}
                  </h3>
                  <p className="text-[13px] text-text-secondary">
                    {t.settings.backup.resetDescription}
                  </p>
                </div>
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={backupBusy}
                    onClick={() => setConfirmResetOpen(true)}
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                    {t.settings.backup.resetButton}
                  </Button>
                </div>

                <div className="pt-4 border-t border-border-subtle flex flex-col gap-2">
                  <h3 className="text-[15px] font-semibold text-text-primary">
                    {t.settings.backup.cleanTitle}
                  </h3>
                  <p className="text-[13px] text-text-secondary">
                    {t.settings.backup.cleanDescription}
                  </p>
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={backupBusy}
                      className="text-danger hover:bg-[var(--danger-bg)]"
                      onClick={() => setConfirmClearOpen(true)}
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      {t.settings.backup.cleanButton}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* IndexedDB 65-table count inspector */}
          <div className="surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[16px] font-semibold text-text-primary flex items-center gap-2">
                  <Database className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                  {t.settings.backup.dbInspectorTitle}
                </h3>
                <p className="text-[13px] text-text-secondary">
                  {t.settings.backup.dbInspectorSubtitle}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-control)] bg-surface-inset p-0.5">
                  <button
                    type="button"
                    onClick={() => setTableFilter('with_data')}
                    className={cn(
                      'h-7 px-2.5 rounded-[6px] text-[12px] font-semibold cursor-pointer whitespace-nowrap',
                      tableFilter === 'with_data'
                        ? 'bg-surface-elevated text-text-primary surface-ring'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {t.settings.backup.filterWithData}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableFilter('all')}
                    className={cn(
                      'h-7 px-2.5 rounded-[6px] text-[12px] font-semibold cursor-pointer whitespace-nowrap',
                      tableFilter === 'all'
                        ? 'bg-surface-elevated text-text-primary surface-ring'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {formatMessage(t.settings.backup.filterAll, { count: ALL_TABLE_NAMES.length })}
                  </button>
                </div>
                <div className="relative">
                  <Search
                    className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.5}
                  />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder={t.settings.backup.searchTables}
                    className="h-8 pl-8 pr-3 rounded-[var(--radius-control)] bg-surface-inset text-[13px] text-text-primary placeholder:text-text-muted border border-transparent focus:border-border-strong"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-border-subtle max-h-[360px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-surface-elevated">
                  <tr className="border-b border-border-subtle text-[12px] font-semibold text-text-secondary">
                    <th className="py-2.5 pr-4">{t.settings.backup.tableNameCol}</th>
                    <th className="py-2.5 text-right">{t.settings.backup.tableCountCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTables.map((row) => (
                    <tr
                      key={row.name}
                      className="h-10 border-b border-border-subtle last:border-b-0 hover:bg-state-hover transition-colors"
                    >
                      <td className="pr-4 font-mono text-[13px] text-text-primary">{row.name}</td>
                      <td className="text-right font-mono text-[13px] tabular-nums text-text-secondary">
                        {row.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ConfirmDialog
            open={Boolean(pendingImport)}
            title={t.settings.backup.importConfirmTitle}
            description={
              pendingImport
                ? formatMessage(t.settings.backup.importConfirmBody, {
                    count: pendingImport.totalRecords,
                    file: pendingImport.fileName,
                  })
                : ''
            }
            confirmLabel={t.common.confirm}
            cancelLabel={t.common.cancel}
            loading={backupBusy}
            onConfirm={() => void handleConfirmImport()}
            onCancel={() => setPendingImport(null)}
          />

          <ConfirmDialog
            open={confirmResetOpen}
            title={t.settings.backup.resetConfirmTitle}
            description={t.settings.backup.resetConfirmBody}
            confirmLabel={t.settings.backup.resetButton}
            cancelLabel={t.common.cancel}
            destructive
            loading={backupBusy}
            onConfirm={() => void handleConfirmReset()}
            onCancel={() => setConfirmResetOpen(false)}
          />

          <ConfirmDialog
            open={confirmClearOpen}
            title={t.settings.backup.cleanConfirmTitle}
            description={t.settings.backup.cleanConfirmBody}
            confirmLabel={t.settings.backup.cleanButton}
            cancelLabel={t.common.cancel}
            destructive
            loading={backupBusy}
            onConfirm={() => void handleConfirmClear()}
            onCancel={() => setConfirmClearOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
