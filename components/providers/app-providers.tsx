'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  Organization,
  Plan,
  PlanEntitlement,
  PlanOffer,
  PlanPrice,
  Profile,
} from '@/types/database';
import {
  DEFAULT_LOCALE,
  getDictionary,
  type LocaleCode,
  type TranslationDictionary,
} from '@/i18n';
import { localPrefsStore, type ThemePreference } from '@/lib/db/local-storage';
import { localRepositories } from '@/repositories/local';
import { ensureDatabaseSeeded } from '@/repositories/seed';
import { localAuthService, type AuthSession, type RegisterInput } from '@/services/auth';
import { themeService } from '@/services/theme';
import { nowUtc } from '@/domain/ids';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'neutral' | 'success' | 'warning' | 'danger';
}

interface AppContextValue {
  isReady: boolean;
  session: AuthSession | null;
  locale: LocaleCode;
  t: TranslationDictionary;
  theme: ThemePreference;
  effectiveTheme: 'light' | 'dark';
  plans: Plan[];
  planPrices: PlanPrice[];
  planOffers: PlanOffer[];
  activePlan: Plan | null;
  activeEntitlements: PlanEntitlement[];
  allEntitlements: PlanEntitlement[];
  toasts: ToastItem[];
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  setTheme: (pref: ThemePreference) => void;
  setLocale: (next: LocaleCode) => Promise<void>;
  refreshSession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; errorCode?: string }>;
  signInDemo: () => Promise<{ ok: boolean; errorCode?: string }>;
  register: (input: RegisterInput) => Promise<{ ok: boolean; errorCode?: string }>;
  completeOnboarding: (updates: {
    fullName: string;
    organizationName: string;
    locale: LocaleCode;
    timezone: string;
    currency: string;
  }) => Promise<boolean>;
  updateProfile: (updates: Partial<Pick<Profile, 'full_name' | 'timezone'>>) => Promise<void>;
  updateOrganization: (
    updates: Partial<Pick<Organization, 'name' | 'slug' | 'default_timezone' | 'default_currency' | 'locale'>>,
  ) => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [preAuthLocale, setPreAuthLocale] = useState<LocaleCode>(DEFAULT_LOCALE);
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>('light');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planPrices, setPlanPrices] = useState<PlanPrice[]>([]);
  const [planOffers, setPlanOffers] = useState<PlanOffer[]>([]);
  const [allEntitlements, setAllEntitlements] = useState<PlanEntitlement[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const locale: LocaleCode = session?.organization.locale ?? preAuthLocale;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'neutral') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    [],
  );

  const loadCatalog = useCallback(async () => {
    const [loadedPlans, loadedPrices, loadedOffers, loadedEnts] = await Promise.all([
      localRepositories.plans.listPlans(),
      localRepositories.plans.listPrices(),
      localRepositories.plans.listOffers(),
      localRepositories.plans.listAllEntitlements(),
    ]);
    setPlans(loadedPlans);
    setPlanPrices(loadedPrices);
    setPlanOffers(loadedOffers);
    setAllEntitlements(loadedEnts);
  }, []);

  const refreshSession = useCallback(async () => {
    const current = await localAuthService.getSession();
    setSession(current);
    await loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const storedTheme = themeService.getPreference();
      const resolvedTheme = themeService.applyCurrent();
      const storedLocale = localPrefsStore.getPreAuthLocale();

      await ensureDatabaseSeeded();
      const [currentSession] = await Promise.all([
        localAuthService.getSession(),
        loadCatalog(),
      ]);

      if (!active) return;
      setThemeState(storedTheme);
      setEffectiveTheme(resolvedTheme);
      setPreAuthLocale(storedLocale);
      setSession(currentSession);
      setIsReady(true);
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadCatalog]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setEffectiveTheme(themeService.applyCurrent());
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  const setTheme = useCallback((pref: ThemePreference) => {
    const nextEffective = themeService.setPreference(pref);
    setThemeState(pref);
    setEffectiveTheme(nextEffective);
  }, []);

  const setLocale = useCallback(
    async (next: LocaleCode) => {
      setPreAuthLocale(next);
      localPrefsStore.setPreAuthLocale(next);
      if (session) {
        const updatedOrg: Organization = {
          ...session.organization,
          locale: next,
          updated_at: nowUtc(),
        };
        await localRepositories.organizations.upsert(updatedOrg);
        setSession((prev) =>
          prev
            ? {
                ...prev,
                organization: updatedOrg,
                organizations: prev.organizations.map((o) =>
                  o.id === updatedOrg.id ? updatedOrg : o,
                ),
              }
            : null,
        );
      }
    },
    [session],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await localAuthService.signIn(email, password);
      if (result.ok && result.session) {
        setSession(result.session);
        await loadCatalog();
      }
      return { ok: result.ok, errorCode: result.errorCode };
    },
    [loadCatalog],
  );

  const signInDemo = useCallback(async () => {
    const result = await localAuthService.signInDemo();
    if (result.ok && result.session) {
      setSession(result.session);
      await loadCatalog();
    }
    return { ok: result.ok, errorCode: result.errorCode };
  }, [loadCatalog]);

  const register = useCallback(
    async (input: RegisterInput) => {
      const result = await localAuthService.register(input);
      if (result.ok && result.session) {
        setSession(result.session);
        setPreAuthLocale(input.locale);
        await loadCatalog();
      }
      return { ok: result.ok, errorCode: result.errorCode };
    },
    [loadCatalog],
  );

  const completeOnboarding = useCallback(
    async (updates: {
      fullName: string;
      organizationName: string;
      locale: LocaleCode;
      timezone: string;
      currency: string;
    }) => {
      if (!session) return false;
      const updated = await localAuthService.completeOnboarding(
        session.user.id,
        session.organization.id,
        updates,
      );
      if (updated) {
        setSession(updated);
        setPreAuthLocale(updates.locale);
        return true;
      }
      return false;
    },
    [session],
  );

  const updateProfile = useCallback(
    async (updates: Partial<Pick<Profile, 'full_name' | 'timezone'>>) => {
      if (!session) return;
      const updated: Profile = {
        ...session.user,
        ...updates,
        updated_at: nowUtc(),
      };
      await localRepositories.profiles.upsert(updated);
      setSession((prev) => (prev ? { ...prev, user: updated } : null));
    },
    [session],
  );

  const updateOrganization = useCallback(
    async (
      updates: Partial<
        Pick<
          Organization,
          'name' | 'slug' | 'default_timezone' | 'default_currency' | 'locale'
        >
      >,
    ) => {
      if (!session) return;
      const updated: Organization = {
        ...session.organization,
        ...updates,
        updated_at: nowUtc(),
      };
      await localRepositories.organizations.upsert(updated);
      if (updates.locale) {
        setPreAuthLocale(updates.locale);
        localPrefsStore.setPreAuthLocale(updates.locale);
      }
      setSession((prev) =>
        prev
          ? {
              ...prev,
              organization: updated,
              organizations: prev.organizations.map((o) =>
                o.id === updated.id ? updated : o,
              ),
            }
          : null,
      );
    },
    [session],
  );

  const signOut = useCallback(async () => {
    await localAuthService.signOut();
    setSession(null);
  }, []);

  const activePlan = useMemo(() => {
    if (!session) return null;
    return plans.find((p) => p.id === session.organization.plan_id) ?? null;
  }, [plans, session]);

  const activeEntitlements = useMemo(() => {
    if (!activePlan) return [];
    return allEntitlements.filter((e) => e.plan_id === activePlan.id);
  }, [activePlan, allEntitlements]);

  const t = useMemo(() => getDictionary(locale), [locale]);

  const value: AppContextValue = useMemo(
    () => ({
      isReady,
      session,
      locale,
      t,
      theme,
      effectiveTheme,
      plans,
      planPrices,
      planOffers,
      activePlan,
      activeEntitlements,
      allEntitlements,
      toasts,
      pushToast,
      dismissToast,
      setTheme,
      setLocale,
      refreshSession,
      signIn,
      signInDemo,
      register,
      completeOnboarding,
      updateProfile,
      updateOrganization,
      signOut,
    }),
    [
      isReady,
      session,
      locale,
      t,
      theme,
      effectiveTheme,
      plans,
      planPrices,
      planOffers,
      activePlan,
      activeEntitlements,
      allEntitlements,
      toasts,
      pushToast,
      dismissToast,
      setTheme,
      setLocale,
      refreshSession,
      signIn,
      signInDemo,
      register,
      completeOnboarding,
      updateProfile,
      updateOrganization,
      signOut,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <ToastHost toasts={toasts} onDismiss={dismissToast} closeLabel={t.common.close} />
    </AppContext.Provider>
  );
}

function ToastHost({
  toasts,
  onDismiss,
  closeLabel,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  closeLabel: string;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneColor =
          toast.tone === 'success'
            ? 'text-success'
            : toast.tone === 'warning'
              ? 'warning-readable'
              : toast.tone === 'danger'
                ? 'text-danger'
                : 'text-text-primary';

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto surface-elevated-panel rounded-[var(--radius-card)] px-4 py-3 flex items-center justify-between gap-3 text-[14px] font-medium transition-transform duration-200"
          >
            <span className={toneColor}>{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-text-muted hover:text-text-primary text-[12px] px-1.5 py-0.5 rounded-[var(--radius-control)] whitespace-nowrap shrink-0"
              aria-label={closeLabel}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProviders');
  }
  return ctx;
}
