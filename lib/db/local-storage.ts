'use client';

import type { LocaleCode } from '@/i18n';
import type { PageDocument, PageSettings } from '@/domain/builder/schema';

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

  getRecoveryDraft(pageId: string): LocalRecoveryDraft | null {
    if (!canUseStorage() || !pageId) return null;
    try {
      const raw = window.localStorage.getItem(`ssp_recovery_${pageId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LocalRecoveryDraft;
      if (!parsed || typeof parsed.savedAt !== 'string' || !parsed.doc) return null;
      return parsed;
    } catch {
      return null;
    }
  },
  setRecoveryDraft(pageId: string, draft: LocalRecoveryDraft): void {
    if (!canUseStorage() || !pageId) return;
    try {
      window.localStorage.setItem(`ssp_recovery_${pageId}`, JSON.stringify(draft));
    } catch {
      // Ignore quota errors on temporary crash-recovery copy
    }
  },
  clearRecoveryDraft(pageId: string): void {
    if (!canUseStorage() || !pageId) return;
    window.localStorage.removeItem(`ssp_recovery_${pageId}`);
  },

  getVisitorId(orgId: string): string | null {
    if (!canUseStorage() || !orgId) return null;
    return window.localStorage.getItem(`ssp_visitor_${orgId}`);
  },
  setVisitorId(orgId: string, visitorId: string): void {
    if (!canUseStorage() || !orgId) return;
    window.localStorage.setItem(`ssp_visitor_${orgId}`, visitorId);
  },

  getSessionState(orgId: string): LocalSessionState | null {
    if (!canUseStorage() || !orgId) return null;
    try {
      const raw = window.localStorage.getItem(`ssp_session_${orgId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LocalSessionState;
      if (!parsed || typeof parsed.sessionId !== 'string' || typeof parsed.lastActiveAt !== 'string') {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },
  setSessionState(orgId: string, state: LocalSessionState): void {
    if (!canUseStorage() || !orgId) return;
    try {
      window.localStorage.setItem(`ssp_session_${orgId}`, JSON.stringify(state));
    } catch {
      // Ignore quota errors on tiny session pointer
    }
  },

  getConsentChoice(orgId: string): 'unknown' | 'granted' | 'denied' {
    if (!canUseStorage() || !orgId) return 'unknown';
    const raw = window.localStorage.getItem(`ssp_consent_${orgId}`);
    if (raw === 'granted' || raw === 'denied') return raw;
    return 'unknown';
  },
  setConsentChoice(orgId: string, status: 'unknown' | 'granted' | 'denied'): void {
    if (!canUseStorage() || !orgId) return;
    window.localStorage.setItem(`ssp_consent_${orgId}`, status);
  },
};

export interface LocalRecoveryDraft {
  doc: PageDocument;
  settings: PageSettings;
  name: string;
  slug: string;
  savedAt: string;
}

export interface LocalUtmSnapshot {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
}

export interface LocalSessionState {
  sessionId: string;
  startedAt: string;
  lastActiveAt: string;
  referrer: string | null;
  landingUrl: string | null;
  utm: LocalUtmSnapshot;
}
