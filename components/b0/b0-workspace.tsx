'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Database,
  HardDriveDownload,
  Layers,
  LogOut,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { LocaleSwitcher, ThemeSwitcher } from '@/components/ui/theme-locale-controls';
import { B0SettingsPanel, type SettingsTab } from './b0-settings-panel';
import { localRepositories } from '@/repositories/local';
import { ALL_TABLE_NAMES } from '@/lib/db/schema';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type B0View = 'overview' | 'settings';

export function B0Workspace() {
  const {
    session,
    t,
    locale,
    activePlan,
    activeEntitlements,
    setLocale,
    setTheme,
    effectiveTheme,
    signOut,
  } = useApp();

  const [view, setView] = useState<B0View>('overview');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profile');
  const [orgCounts, setOrgCounts] = useState<Record<string, number>>({});

  const fetchOrgCounts = useCallback(async (orgId: string) => {
    const [
      funnels,
      funnelPages,
      forms,
      contacts,
      appointments,
      sales,
      trackingEvents,
      mediaAssets,
      members,
    ] = await Promise.all([
      localRepositories.funnels.countByOrganization(orgId),
      localRepositories.funnelPages.countByOrganization(orgId),
      localRepositories.forms.countByOrganization(orgId),
      localRepositories.contacts.countByOrganization(orgId),
      localRepositories.appointments.countByOrganization(orgId),
      localRepositories.sales.countByOrganization(orgId),
      localRepositories.trackingEvents.countByOrganization(orgId),
      localRepositories.mediaAssets.countByOrganization(orgId),
      localRepositories.organizations.listMembers(orgId),
    ]);

    return {
      funnels,
      funnel_pages: funnelPages,
      forms,
      contacts,
      appointments,
      sales,
      tracking_events: trackingEvents,
      media_assets: mediaAssets,
      members: members.filter((m) => m.status === 'active').length,
      custom_domains: 0,
    };
  }, []);

  const loadCounts = useCallback(async () => {
    if (!session) return;
    const next = await fetchOrgCounts(session.organization.id);
    setOrgCounts(next);
  }, [fetchOrgCounts, session]);

  useEffect(() => {
    const orgId = session?.organization.id;
    if (!orgId) return;
    let active = true;
    void fetchOrgCounts(orgId).then((next) => {
      if (active) setOrgCounts(next);
    });
    return () => {
      active = false;
    };
  }, [fetchOrgCounts, session?.organization.id]);

  const contactsLimit = evaluateNumericLimit(
    activeEntitlements,
    'max_contacts',
    orgCounts.contacts ?? 0,
  );

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setView('settings');
  };

  const navItems: Array<{ id: B0View; label: string; icon: typeof Layers }> = [
    { id: 'overview', label: t.nav.overview, icon: Layers },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const metricRows: Array<{ label: string; value: number }> = [
    { label: t.workspace.summaryMetrics.funnels, value: orgCounts.funnels ?? 0 },
    { label: t.workspace.summaryMetrics.pages, value: orgCounts.funnel_pages ?? 0 },
    { label: t.workspace.summaryMetrics.forms, value: orgCounts.forms ?? 0 },
    { label: t.workspace.summaryMetrics.contacts, value: orgCounts.contacts ?? 0 },
    { label: t.workspace.summaryMetrics.appointments, value: orgCounts.appointments ?? 0 },
    { label: t.workspace.summaryMetrics.sales, value: orgCounts.sales ?? 0 },
    { label: t.workspace.summaryMetrics.trackingEvents, value: orgCounts.tracking_events ?? 0 },
    { label: t.workspace.summaryMetrics.mediaAssets, value: orgCounts.media_assets ?? 0 },
  ];

  return (
    <div className="min-h-screen flex bg-surface-canvas text-text-primary">
      {/* Minimal B0 Sidebar (256px, Anexo B) */}
      <aside className="hidden md:flex w-64 shrink-0 bg-sidebar-bg border-r border-border-subtle flex-col justify-between p-4">
        <div className="flex flex-col gap-6">
          <div className="px-2 pt-1">
            <BrandMark />
          </div>

          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={cn(
                    'flex items-center gap-2.5 h-10 px-3 rounded-[var(--radius-control)] text-[14px] font-medium transition-colors duration-150 cursor-pointer text-left',
                    active
                      ? 'bg-state-active text-text-primary font-semibold'
                      : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="px-3 pt-4 border-t border-border-subtle flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-text-primary">
              {t.nav.nextBlocksTitle}
            </span>
            <p className="text-[12px] text-text-secondary leading-relaxed">
              {t.nav.nextBlocksHint}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-4 border-t border-border-subtle">
          <div className="px-2 flex flex-col">
            <span className="text-[13px] font-semibold text-text-primary truncate">
              {session?.user.full_name}
            </span>
            <span className="text-[12px] text-text-secondary truncate">
              {session?.organization.name}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="justify-start px-2 text-text-secondary hover:text-text-primary"
            onClick={() => void signOut()}
          >
            <LogOut className="h-4 w-4" strokeWidth={1.5} />
            {t.common.logout}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-12 px-4 sm:px-6 bg-surface-header border-b border-border-subtle flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden">
              <BrandMark showName={false} size="sm" />
            </div>
            <div className="flex items-center gap-1 md:hidden">
              <button
                type="button"
                onClick={() => setView('overview')}
                className={cn(
                  'h-8 px-2.5 rounded-[var(--radius-control)] text-[13px] font-medium whitespace-nowrap',
                  view === 'overview'
                    ? 'bg-state-active text-text-primary'
                    : 'text-text-secondary',
                )}
              >
                {t.nav.overview}
              </button>
              <button
                type="button"
                onClick={() => setView('settings')}
                className={cn(
                  'h-8 px-2.5 rounded-[var(--radius-control)] text-[13px] font-medium whitespace-nowrap',
                  view === 'settings'
                    ? 'bg-state-active text-text-primary'
                    : 'text-text-secondary',
                )}
              >
                {t.nav.settings}
              </button>
            </div>
            <span className="hidden md:inline text-[13px] font-medium text-text-secondary truncate">
              {session?.organization.name} · {t.common.phaseANote}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LocaleSwitcher />
            <ThemeSwitcher />
            <Button
              variant="ghost"
              size="xs"
              className="md:hidden"
              onClick={() => void signOut()}
              aria-label={t.common.logout}
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 max-w-[1280px] w-full mx-auto">
          {view === 'overview' ? (
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <p className="text-[13px] font-medium text-text-secondary">
                    {formatMessage(t.workspace.greeting, {
                      name: session?.user.full_name.split(' ')[0] ?? '',
                    })}
                  </p>
                  <h1 className="text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
                    {t.workspace.title}
                  </h1>
                  <p className="text-[14px] text-text-secondary max-w-2xl leading-relaxed">
                    {t.workspace.subtitle}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openSettings('backup')}>
                    <HardDriveDownload className="h-4 w-4" strokeWidth={1.5} />
                    {t.workspace.openBackup}
                  </Button>
                  <Button size="sm" onClick={() => openSettings('organization')}>
                    <Settings className="h-4 w-4" strokeWidth={1.5} />
                    {t.workspace.openSettings}
                  </Button>
                </div>
              </div>

              {/* 4 key foundation cards (Anexo B §6.3) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-text-secondary">
                    <Building2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span className="text-[13px] font-medium">{t.workspace.activeOrg}</span>
                  </div>
                  <p className="text-[18px] font-semibold text-text-primary truncate">
                    {session?.organization.name}
                  </p>
                  <span className="text-[12px] text-text-muted font-mono truncate">
                    {session?.organization.slug}
                  </span>
                </div>

                <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-text-secondary">
                    <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span className="text-[13px] font-medium">{t.workspace.activePlan}</span>
                  </div>
                  <p className="text-[24px] font-semibold text-text-primary leading-none">
                    {activePlan?.name ?? 'FREE'}
                  </p>
                  <span className="text-[12px] text-text-muted">
                    {t.common.owner} · {session?.organization.default_currency}
                  </span>
                </div>

                <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-text-secondary">
                    <Layers className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span className="text-[13px] font-medium">{t.workspace.contactsUsage}</span>
                  </div>
                  <p className="text-[24px] font-semibold text-text-primary tabular-nums leading-none">
                    {contactsLimit.used}
                    <span className="text-[14px] font-medium text-text-muted">
                      {' '}
                      / {contactsLimit.isUnlimited ? t.common.unlimited : contactsLimit.limit}
                    </span>
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-surface-inset overflow-hidden mt-1">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${Math.max(2, contactsLimit.percent)}%` }}
                    />
                  </div>
                </div>

                <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-text-secondary">
                    <Database className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span className="text-[13px] font-medium">{t.workspace.dbStores}</span>
                  </div>
                  <p className="text-[24px] font-semibold text-text-primary tabular-nums leading-none">
                    {ALL_TABLE_NAMES.length}
                  </p>
                  <span className="text-[12px] text-text-muted leading-snug">
                    {t.workspace.dbStoresSub}
                  </span>
                </div>
              </div>

              {/* Populated data verification table + architecture note */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 surface-card rounded-[var(--radius-panel)] p-6 flex flex-col gap-4">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="text-[18px] font-semibold text-text-primary">
                      {t.workspace.demoLoadedTitle}
                    </h2>
                    <p className="text-[13px] text-text-secondary leading-relaxed">
                      {t.workspace.demoLoadedDescription}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {metricRows.map((row) => (
                      <div
                        key={row.label}
                        className="rounded-[var(--radius-card)] bg-surface-panel px-4 py-3 flex flex-col gap-1"
                      >
                        <span className="text-[12px] text-text-secondary">{row.label}</span>
                        <span className="text-[20px] font-semibold text-text-primary tabular-nums">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 surface-card rounded-[var(--radius-panel)] p-6 flex flex-col justify-between gap-5">
                  <div className="flex flex-col gap-2">
                    <h2 className="text-[18px] font-semibold text-text-primary">
                      {t.workspace.architectureNoteTitle}
                    </h2>
                    <p className="text-[14px] text-text-secondary leading-relaxed">
                      {t.workspace.architectureNoteBody}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-3 border-t border-border-subtle">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void setLocale(locale === 'es' ? 'en' : 'es')}
                    >
                      {t.workspace.testLocale} ({locale === 'es' ? 'EN' : 'ES'})
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setTheme(effectiveTheme === 'dark' ? 'light' : 'dark')}
                    >
                      {t.workspace.testTheme} (
                      {effectiveTheme === 'dark' ? t.theme.light : t.theme.dark})
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <B0SettingsPanel
              key={`${session?.user.id ?? ''}:${session?.user.updated_at ?? ''}:${session?.organization.updated_at ?? ''}`}
              activeTab={settingsTab}
              onTabChange={setSettingsTab}
              orgCounts={orgCounts}
              onDataChanged={loadCounts}
            />
          )}
        </main>
      </div>
    </div>
  );
}
