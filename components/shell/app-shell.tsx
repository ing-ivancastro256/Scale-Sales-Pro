'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
  FileText,
  Filter,
  HelpCircle,
  Home,
  IdCard,
  LogOut,
  Menu,
  Plug,
  Search,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '@/components/providers/app-providers';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { LocaleSwitcher, ThemeSwitcher } from '@/components/ui/theme-locale-controls';
import { B0SettingsPanel, type SettingsTab } from '@/components/b0/b0-settings-panel';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import { FunnelsView } from '@/components/funnels/funnels-view';
import { VirtualCardEditor } from '@/components/virtual-card/virtual-card-editor';
import { FormsView } from '@/components/forms/forms-view';
import { CalendarView } from '@/components/calendar/calendar-view';
import { TrackingView } from '@/components/tracking/tracking-view';
import { CrmView } from '@/components/crm/crm-view';
import { AnalyticsView } from '@/components/analytics/analytics-view';
import { IntegrationsView } from '@/components/integrations/integrations-view';
import { SuperAdminView } from '@/components/super-admin/super-admin-view';
import { StandaloneLibraryView } from '@/components/builder/standalone-library-view';
import { ModulePreview, type PreviewModuleKey } from './module-preview';
import {
  computeDashboardMetrics,
  type DashboardDataset,
  type DashboardPeriod,
} from '@/domain/dashboard';
import { localRepositories } from '@/repositories/local';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

export type ShellRoute =
  | 'dashboard'
  | 'virtual_card'
  | 'funnels'
  | 'library'
  | 'forms'
  | 'calendar'
  | 'tracking'
  | 'crm'
  | 'analytics'
  | 'integrations'
  | 'settings'
  | 'super_admin';

export function AppShell() {
  const { session, t, locale, activePlan, activeEntitlements, signOut } = useApp();

  const [route, setRoute] = useState<ShellRoute>('dashboard');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profile');
  const [period, setPeriod] = useState<DashboardPeriod>('30d');
  const [dataset, setDataset] = useState<DashboardDataset | null>(null);
  const [customDomainsCount, setCustomDomainsCount] = useState(0);
  const [initialBuilderPageId, setInitialBuilderPageId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const fetchDataset = useCallback(
    async (orgId: string): Promise<DashboardDataset> => {
      const [
        funnels,
        funnelPages,
        forms,
        formSubmissions,
        virtualCards,
        cardLinks,
        contacts,
        appointments,
        appointmentTypes,
        opportunities,
        sales,
        salePayments,
        activities,
        contactEvents,
        visitors,
        sessions,
        trackingEvents,
        attribution,
        members,
      ] = await Promise.all([
        localRepositories.funnels.listByOrganization(orgId),
        localRepositories.funnelPages.listByOrganization(orgId),
        localRepositories.forms.listByOrganization(orgId),
        localRepositories.formSubmissions.listByOrganization(orgId),
        localRepositories.virtualCards.listByOrganization(orgId),
        localRepositories.cardLinks.listByOrganization(orgId),
        localRepositories.contacts.listByOrganization(orgId),
        localRepositories.appointments.listByOrganization(orgId),
        localRepositories.appointmentTypes.listByOrganization(orgId),
        localRepositories.opportunities.listByOrganization(orgId),
        localRepositories.sales.listByOrganization(orgId),
        localRepositories.salePayments.listByOrganization(orgId),
        localRepositories.activities.listByOrganization(orgId),
        localRepositories.contactEvents.listByOrganization(orgId),
        localRepositories.visitors.listByOrganization(orgId),
        localRepositories.sessions.listByOrganization(orgId),
        localRepositories.trackingEvents.listByOrganization(orgId),
        localRepositories.attribution.listByOrganization(orgId),
        localRepositories.organizations.listMembers(orgId),
      ]);

      return {
        funnels,
        funnelPages,
        forms,
        formSubmissions,
        virtualCards,
        cardLinks,
        contacts,
        appointments,
        appointmentTypes,
        opportunities,
        sales,
        salePayments,
        activities,
        contactEvents,
        visitors,
        sessions,
        trackingEvents,
        attribution,
        entitlements: activeEntitlements,
        activeMembersCount: members.filter((m) => m.status === 'active').length,
      };
    },
    [activeEntitlements],
  );

  useEffect(() => {
    const orgId = session?.organization.id;
    if (!orgId) return;
    let active = true;
    void Promise.all([
      fetchDataset(orgId),
      localRepositories.customDomains.countByOrganization(orgId),
    ]).then(([loaded, domainsCount]) => {
      if (!active) return;
      setDataset(loaded);
      setCustomDomainsCount(domainsCount);
    });
    return () => {
      active = false;
    };
  }, [fetchDataset, session?.organization.id]);

  const reloadDataset = useCallback(async () => {
    if (!session) return;
    const [loaded, domainsCount] = await Promise.all([
      fetchDataset(session.organization.id),
      localRepositories.customDomains.countByOrganization(session.organization.id),
    ]);
    setDataset(loaded);
    setCustomDomainsCount(domainsCount);
  }, [fetchDataset, session]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
        setHelpOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const metrics = useMemo(() => {
    if (!dataset) return null;
    return computeDashboardMetrics(
      { ...dataset, entitlements: activeEntitlements },
      period,
      session?.organization.default_currency ?? 'USD',
      locale,
    );
  }, [dataset, activeEntitlements, period, session?.organization.default_currency, locale]);

  const orgCounts = useMemo((): Record<string, number> => {
    if (!dataset) return {};
    return {
      funnels: dataset.funnels.length,
      funnel_pages: dataset.funnelPages.length,
      forms: dataset.forms.length,
      contacts: dataset.contacts.length,
      appointments: dataset.appointments.length,
      sales: dataset.sales.length,
      tracking_events: dataset.trackingEvents.length,
      members: dataset.activeMembersCount,
      custom_domains: customDomainsCount,
    };
  }, [dataset, customDomainsCount]);

  const navigate = (nextRoute: string, tab?: string) => {
    setRoute(nextRoute as ShellRoute);
    if (nextRoute === 'settings' && tab) {
      setSettingsTab(tab as SettingsTab);
    }
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
    setSearchFocused(false);
  };

  const navItems: Array<{ id: ShellRoute; label: string; icon: typeof Home }> = useMemo(
    () => [
      { id: 'dashboard', label: t.shell.nav.dashboard, icon: Home },
      { id: 'virtual_card', label: t.shell.nav.virtualCard, icon: IdCard },
      { id: 'funnels', label: t.shell.nav.funnels, icon: Filter },
      { id: 'library', label: t.shell.nav.library, icon: BookOpen },
      { id: 'forms', label: t.shell.nav.forms, icon: FileText },
      { id: 'calendar', label: t.shell.nav.calendar, icon: Calendar },
      { id: 'tracking', label: t.shell.nav.tracking, icon: Activity },
      { id: 'crm', label: t.shell.nav.crm, icon: Users },
      { id: 'analytics', label: t.shell.nav.analytics, icon: BarChart3 },
      { id: 'integrations', label: t.shell.nav.integrations, icon: Plug },
      { id: 'settings', label: t.shell.nav.settings, icon: Settings },
    ],
    [t],
  );

  // Live global search across funnels, contacts, and modules
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !dataset) return null;
    const matchedModules = navItems.filter((item) => item.label.toLowerCase().includes(q));
    const matchedFunnels = dataset.funnels
      .filter((f) => f.name.toLowerCase().includes(q) || f.slug.toLowerCase().includes(q))
      .slice(0, 4);
    const matchedContacts = dataset.contacts
      .filter((c) => {
        if (c.is_locked_by_plan) return false;
        const full = `${c.first_name} ${c.last_name}`.toLowerCase();
        return full.includes(q) || (c.email?.toLowerCase().includes(q) ?? false);
      })
      .slice(0, 4);
    return { matchedModules, matchedFunnels, matchedContacts };
  }, [searchQuery, dataset, navItems]);

  const showUpgradeCard = activePlan?.code === 'free' || activePlan?.code === 'starter';
  const initials = (session?.user.full_name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const alerts = metrics?.alerts ?? [];

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4 gap-4">
      <div className="flex flex-col gap-5 min-h-0 overflow-y-auto">
        <div className="flex items-center justify-between px-2 pt-1">
          <BrandMark />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-[var(--radius-control)] text-text-secondary hover:bg-state-hover cursor-pointer"
            aria-label={t.shell.closeMenu}
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <nav className="flex flex-col gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={cn(
                  'flex items-center gap-2.5 h-9 px-3 rounded-[var(--radius-control)] text-[14px] font-medium transition-colors duration-150 cursor-pointer text-left',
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
          <button
            type="button"
            onClick={() => {
              setHelpOpen(true);
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 h-9 px-3 rounded-[var(--radius-control)] text-[14px] font-medium text-text-secondary hover:bg-state-hover hover:text-text-primary transition-colors duration-150 cursor-pointer text-left"
          >
            <HelpCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">{t.shell.nav.help}</span>
          </button>

          <div className="my-1.5 border-t border-border-subtle" />

          <button
            type="button"
            onClick={() => navigate('super_admin')}
            className={cn(
              'flex items-center gap-2.5 h-9 px-3 rounded-[var(--radius-control)] text-[14px] font-medium transition-colors duration-150 cursor-pointer text-left',
              route === 'super_admin'
                ? 'bg-state-active text-text-primary font-semibold'
                : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
            )}
          >
            <Shield className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span className="truncate">{t.shell.nav.superAdmin}</span>
          </button>
        </nav>
      </div>

      {showUpgradeCard && (
        <div className="rounded-[var(--radius-card)] bg-surface-elevated surface-ring p-4 flex flex-col gap-2.5 shrink-0">
          <div className="flex flex-col gap-1">
            <span className="text-[14px] font-semibold text-text-primary">
              {t.shell.upgradeCardTitle}
            </span>
            <p className="text-[12px] text-text-secondary leading-relaxed">
              {t.shell.upgradeCardBody}
            </p>
          </div>
          <Button
            size="sm"
            className="w-full"
            onClick={() => navigate('settings', 'plan')}
          >
            {t.shell.upgradeCardCta}
          </Button>
        </div>
      )}
    </div>
  );

  const previewStats = (key: PreviewModuleKey): Array<{ label: string; value: number }> => {
    if (!dataset) return [];
    switch (key) {
      case 'virtual_card':
        return [
          { label: t.modules.virtualCard.statCard, value: dataset.virtualCards.length },
          { label: t.modules.virtualCard.statLinks, value: dataset.cardLinks.length },
        ];
      case 'funnels':
        return [
          { label: t.modules.funnels.statFunnels, value: dataset.funnels.length },
          { label: t.modules.funnels.statPages, value: dataset.funnelPages.length },
        ];
      case 'library':
        return [{ label: t.modules.library.statResources, value: 0 }];
      case 'forms':
        return [
          { label: t.modules.forms.statForms, value: dataset.forms.length },
          { label: t.modules.forms.statSubmissions, value: dataset.formSubmissions.length },
        ];
      case 'calendar':
        return [
          { label: t.modules.calendar.statTypes, value: dataset.appointmentTypes.length },
          { label: t.modules.calendar.statAppointments, value: dataset.appointments.length },
        ];
      case 'crm':
        return [
          { label: t.modules.crm.statContacts, value: dataset.contacts.length },
          { label: t.modules.crm.statOpportunities, value: dataset.opportunities.length },
          { label: t.modules.crm.statSales, value: dataset.sales.length },
          { label: t.modules.crm.statPayments, value: dataset.salePayments.length },
        ];
      case 'analytics':
        return [
          { label: t.modules.analytics.statEvents, value: dataset.trackingEvents.length },
          { label: t.modules.analytics.statVisitors, value: dataset.visitors.length },
        ];
      case 'integrations':
        return [
          { label: t.modules.integrations.statDomains, value: 0 },
          { label: t.modules.integrations.statIntegrations, value: 0 },
        ];
    }
  };

  return (
    <div className="min-h-screen flex bg-surface-canvas text-text-primary">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-sidebar-bg border-r border-border-subtle flex-col sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-sidebar-bg h-full shadow-[var(--shadow-elevated)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header 48px (Anexo B §6.4) */}
        <header className="h-12 px-4 sm:px-6 bg-surface-header border-b border-border-subtle flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-[var(--radius-control)] hover:bg-state-hover cursor-pointer shrink-0"
              aria-label={t.shell.openMenu}
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>

            {/* Live Global Search */}
            <div ref={searchRef} className="relative flex-1 max-w-md min-w-0">
              <Search
                className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder={t.shell.searchPlaceholder}
                className="h-8 w-full rounded-[var(--radius-control)] bg-surface-inset pl-9 pr-3 text-[13px] text-text-primary placeholder:text-text-muted border border-transparent focus:border-border-strong transition-colors"
              />
              {searchFocused && searchQuery.trim().length > 0 && searchResults && (
                <div className="absolute left-0 right-0 top-10 rounded-[var(--radius-card)] surface-elevated-panel p-2 flex flex-col gap-2 z-40 max-h-80 overflow-y-auto">
                  {searchResults.matchedModules.length === 0 &&
                  searchResults.matchedFunnels.length === 0 &&
                  searchResults.matchedContacts.length === 0 ? (
                    <p className="text-[13px] text-text-secondary px-2 py-3 text-center">
                      {formatMessage(t.shell.searchNoResults, { query: searchQuery })}
                    </p>
                  ) : (
                    <>
                      {searchResults.matchedModules.length > 0 && (
                        <div className="flex flex-col gap-0.5">
                          <span className="px-2 pt-1 text-[12px] font-semibold text-text-muted">
                            {t.shell.searchGroups.modules}
                          </span>
                          {searchResults.matchedModules.map((mod) => (
                            <button
                              key={mod.id}
                              type="button"
                              onClick={() => {
                                navigate(mod.id);
                                setSearchQuery('');
                              }}
                              className="px-2 py-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-left text-[13px] font-medium text-text-primary cursor-pointer"
                            >
                              {mod.label}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.matchedFunnels.length > 0 && (
                        <div className="flex flex-col gap-0.5">
                          <span className="px-2 pt-1 text-[12px] font-semibold text-text-muted">
                            {t.shell.searchGroups.funnels}
                          </span>
                          {searchResults.matchedFunnels.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => {
                                navigate('funnels');
                                setSearchQuery('');
                              }}
                              className="px-2 py-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-left text-[13px] font-medium text-text-primary cursor-pointer"
                            >
                              {f.name}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.matchedContacts.length > 0 && (
                        <div className="flex flex-col gap-0.5">
                          <span className="px-2 pt-1 text-[12px] font-semibold text-text-muted">
                            {t.shell.searchGroups.contacts}
                          </span>
                          {searchResults.matchedContacts.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                navigate('crm');
                                setSearchQuery('');
                              }}
                              className="px-2 py-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-left text-[13px] cursor-pointer flex flex-col"
                            >
                              <span className="font-medium text-text-primary">
                                {c.first_name} {c.last_name}
                              </span>
                              {c.email && (
                                <span className="text-[12px] text-text-secondary">{c.email}</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications / Alerts popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setUserMenuOpen(false);
                }}
                className="relative h-8 w-8 inline-flex items-center justify-center rounded-[var(--radius-control)] hover:bg-state-hover cursor-pointer text-text-primary"
                aria-label={t.shell.notifications}
              >
                <Bell className="h-4 w-4" strokeWidth={1.5} />
                {alerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-warning" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-10 w-80 max-w-[90vw] rounded-[var(--radius-card)] surface-elevated-panel p-4 flex flex-col gap-3 z-40">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-text-primary">
                      {t.shell.notifications}
                    </span>
                    <span className="text-[12px] text-text-muted tabular-nums">
                      {alerts.length}
                    </span>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="text-[13px] text-text-secondary py-2">
                      {t.shell.notificationsEmpty}
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-border-subtle">
                      {alerts.map((al) => {
                        const isLimit = al.kind === 'contacts_80' || al.kind === 'contacts_100';
                        const msg =
                          al.kind === 'contacts_100'
                            ? formatMessage(t.dashboard.alertContacts100, {
                                percent: al.percent ?? 100,
                              })
                            : al.kind === 'contacts_80'
                              ? formatMessage(t.dashboard.alertContacts80, {
                                  percent: al.percent ?? 80,
                                })
                              : al.kind === 'unpublished_funnel'
                                ? formatMessage(t.dashboard.alertUnpublishedFunnel, {
                                    name: al.funnelName ?? '',
                                  })
                                : formatMessage(t.dashboard.alertUnpublishedPages, {
                                    name: al.funnelName ?? '',
                                    count: al.count ?? 0,
                                  });
                        return (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() =>
                              isLimit ? navigate('settings', 'plan') : navigate('funnels')
                            }
                            className="py-2.5 text-left text-[13px] text-text-primary hover:opacity-75 cursor-pointer"
                          >
                            {msg}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Menu Dropdown */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="h-8 pl-1 pr-2 inline-flex items-center gap-2 rounded-[var(--radius-control)] hover:bg-state-hover cursor-pointer"
                aria-label={t.shell.userMenu}
              >
                <span className="h-6 w-6 rounded-full bg-accent text-text-inverse text-[11px] font-semibold inline-flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.5} />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-10 w-64 rounded-[var(--radius-card)] surface-elevated-panel p-2 flex flex-col gap-2 z-40">
                  <div className="px-2.5 py-2 border-b border-border-subtle flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-text-primary truncate">
                        {session?.user.full_name}
                      </span>
                      {activePlan && (
                        <span
                          className={cn(
                            'rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold shrink-0',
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
                    <span className="text-[12px] text-text-secondary truncate">
                      {session?.user.email}
                    </span>
                  </div>

                  <div className="px-2.5 py-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-text-secondary">
                        {t.theme.label}
                      </span>
                      <ThemeSwitcher />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-text-secondary">
                        {t.locale.label}
                      </span>
                      <LocaleSwitcher />
                    </div>
                  </div>

                  <div className="border-t border-border-subtle pt-1 flex flex-col">
                    <button
                      type="button"
                      onClick={() => navigate('settings', 'profile')}
                      className="h-9 px-2.5 rounded-[var(--radius-control)] flex items-center gap-2 text-[13px] font-medium text-text-primary hover:bg-state-hover cursor-pointer text-left"
                    >
                      <Settings className="h-4 w-4 text-text-secondary" strokeWidth={1.5} />
                      {t.shell.nav.settings}
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      className="h-9 px-2.5 rounded-[var(--radius-control)] flex items-center gap-2 text-[13px] font-medium text-danger hover:bg-[var(--danger-bg)] cursor-pointer text-left"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.5} />
                      {t.common.logout}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Scroll Viewport */}
        <main
          className={cn(
            'flex-1 px-4 sm:px-6 py-6 w-full mx-auto',
            route === 'funnels' ? 'max-w-[1600px]' : 'max-w-[1280px]',
          )}
        >
          {route === 'dashboard' && metrics && (
            <DashboardView
              metrics={metrics}
              period={period}
              onPeriodChange={setPeriod}
              onNavigate={navigate}
            />
          )}

          {route === 'dashboard' && !metrics && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-[var(--radius-card)] bg-surface-panel animate-pulse"
                />
              ))}
            </div>
          )}

          {route === 'settings' && (
            <B0SettingsPanel
              key={`${session?.user.id ?? ''}:${session?.user.updated_at ?? ''}:${session?.organization.updated_at ?? ''}`}
              activeTab={settingsTab}
              onTabChange={setSettingsTab}
              orgCounts={orgCounts}
              onDataChanged={reloadDataset}
            />
          )}

          {route === 'funnels' && (
            <FunnelsView
              key={initialBuilderPageId ?? 'default'}
              funnels={dataset?.funnels ?? []}
              funnelPages={dataset?.funnelPages ?? []}
              trackingEvents={dataset?.trackingEvents ?? []}
              initialPageId={initialBuilderPageId}
              onDataChanged={reloadDataset}
              onGoToPlans={() => navigate('settings', 'plan')}
            />
          )}

          {route === 'library' && (
            <StandaloneLibraryView
              onFunnelCreated={async (_funnel, pages) => {
                await reloadDataset();
                setInitialBuilderPageId(pages[0]?.id ?? null);
                navigate('funnels');
              }}
              onGoToPlans={() => navigate('settings', 'plan')}
            />
          )}

          {route === 'virtual_card' && (
            <VirtualCardEditor
              funnels={dataset?.funnels ?? []}
              funnelPages={dataset?.funnelPages ?? []}
              trackingEvents={dataset?.trackingEvents ?? []}
              onDataChanged={reloadDataset}
              onGoToPlans={() => navigate('settings', 'plan')}
            />
          )}

          {route === 'forms' && (
            <FormsView
              forms={dataset?.forms ?? []}
              formSubmissions={dataset?.formSubmissions ?? []}
              contacts={dataset?.contacts ?? []}
              onDataChanged={reloadDataset}
              onGoToPlans={() => navigate('settings', 'plan')}
            />
          )}

          {route === 'calendar' && (
            <CalendarView
              appointmentTypes={dataset?.appointmentTypes ?? []}
              appointments={dataset?.appointments ?? []}
              contacts={dataset?.contacts ?? []}
              forms={dataset?.forms ?? []}
              onDataChanged={reloadDataset}
            />
          )}

          {route === 'tracking' && (
            <TrackingView
              funnels={dataset?.funnels ?? []}
              funnelPages={dataset?.funnelPages ?? []}
              virtualCards={dataset?.virtualCards ?? []}
              appointmentTypes={dataset?.appointmentTypes ?? []}
              contacts={dataset?.contacts ?? []}
              onDataChanged={reloadDataset}
            />
          )}

          {route === 'crm' && (
            <CrmView
              onDataChanged={reloadDataset}
              onGoToPlans={() => navigate('settings', 'plan')}
            />
          )}

          {route === 'analytics' && (
            <AnalyticsView onGoToPlans={() => navigate('settings', 'plan')} />
          )}

          {route === 'integrations' && (
            <IntegrationsView
              onDataChanged={reloadDataset}
              onGoToPlans={() => navigate('settings', 'plan')}
            />
          )}

          {route === 'super_admin' && (
            <SuperAdminView onDataChanged={reloadDataset} />
          )}

          {route !== 'dashboard' &&
            route !== 'settings' &&
            route !== 'funnels' &&
            route !== 'library' &&
            route !== 'virtual_card' &&
            route !== 'forms' &&
            route !== 'calendar' &&
            route !== 'tracking' &&
            route !== 'crm' &&
            route !== 'analytics' &&
            route !== 'integrations' &&
            route !== 'super_admin' && (
              <ModulePreview
                moduleKey={route}
                stats={previewStats(route)}
                onBackDashboard={() => navigate('dashboard')}
              />
            )}
        </main>
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {t.shell.helpTitle}
                </h2>
                <p className="text-[13px] text-text-secondary">{t.shell.helpSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover cursor-pointer text-text-secondary"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex flex-col gap-4 text-[13px]">
              <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-1">
                <span className="font-semibold text-text-primary">
                  {t.shell.helpItems.localStorageTitle}
                </span>
                <p className="text-text-secondary leading-relaxed">
                  {t.shell.helpItems.localStorageBody}
                </p>
              </div>
              <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-1">
                <span className="font-semibold text-text-primary">
                  {t.shell.helpItems.roadmapTitle}
                </span>
                <p className="text-text-secondary leading-relaxed">
                  {t.shell.helpItems.roadmapBody}
                </p>
              </div>
              <div className="rounded-[var(--radius-card)] bg-surface-panel p-4 flex flex-col gap-1">
                <span className="font-semibold text-text-primary">
                  {t.shell.helpItems.phaseBTitle}
                </span>
                <p className="text-text-secondary leading-relaxed">
                  {t.shell.helpItems.phaseBBody}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setHelpOpen(false)}>
                {t.common.close}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
