'use client';

import type { LocaleCode } from '@/i18n';

/**
 * localStorage SOLO almacena datos pequeños (Anexo A §1):
 * sesión simulada, organización activa y preferencias de interfaz.
 */
const KEYS = {
  sessionUserId: 'ssp_session_user_id',
  activeOrgId: 'ssp_active_org_id',
  theme: 'ssp_theme',
  preAuthLocale: 'ssp_preauth_locale',
  seedVersion: 'ssp_seed_version',
} as const;

export type ThemePreference = 'light' | 'dark' | 'system';

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export const localPrefsStore = {
  getSessionUserId(): string | null {
    if (!canUseStorage()) return null;
    return window.localStorage.getItem(KEYS.sessionUserId);
  },
  setSessionUserId(userId: string | null): void {
    if (!canUseStorage()) return;
    if (userId) window.localStorage.setItem(KEYS.sessionUserId, userId);
    else window.localStorage.removeItem(KEYS.sessionUserId);
  },

  getActiveOrgId(): string | null {
    if (!canUseStorage()) return null;
    return window.localStorage.getItem(KEYS.activeOrgId);
  },
  setActiveOrgId(orgId: string | null): void {
    if (!canUseStorage()) return;
    if (orgId) window.localStorage.setItem(KEYS.activeOrgId, orgId);
    else window.localStorage.removeItem(KEYS.activeOrgId);
  },

  getTheme(): ThemePreference {
    if (!canUseStorage()) return 'system';
    const raw = window.localStorage.getItem(KEYS.theme);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
    return 'system';
  },
  setTheme(theme: ThemePreference): void {
    if (!canUseStorage()) return;
    window.localStorage.setItem(KEYS.theme, theme);
  },

  getPreAuthLocale(): LocaleCode {
    if (!canUseStorage()) return 'es';
    const raw = window.localStorage.getItem(KEYS.preAuthLocale);
    return raw === 'en' ? 'en' : 'es';
  },
  setPreAuthLocale(locale: LocaleCode): void {
    if (!canUseStorage()) return;
    window.localStorage.setItem(KEYS.preAuthLocale, locale);
  },

  getSeedVersion(): string | null {
    if (!canUseStorage()) return null;
    return window.localStorage.getItem(KEYS.seedVersion);
  },
  setSeedVersion(version: string | null): void {
    if (!canUseStorage()) return;
    if (version) window.localStorage.setItem(KEYS.seedVersion, version);
    else window.localStorage.removeItem(KEYS.seedVersion);
  },

  clearSession(): void {
    this.setSessionUserId(null);
    this.setActiveOrgId(null);
  },
};
