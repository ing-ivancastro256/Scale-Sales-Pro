'use client';

import type { ThemePreference } from '@/lib/db/local-storage';
import { localPrefsStore } from '@/lib/db/local-storage';

export function resolveEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyThemeToDocument(pref: ThemePreference): 'light' | 'dark' {
  const effective = resolveEffectiveTheme(pref);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', effective === 'dark');
  }
  return effective;
}

export const themeService = {
  getPreference(): ThemePreference {
    return localPrefsStore.getTheme();
  },
  setPreference(pref: ThemePreference): 'light' | 'dark' {
    localPrefsStore.setTheme(pref);
    return applyThemeToDocument(pref);
  },
  applyCurrent(): 'light' | 'dark' {
    return applyThemeToDocument(localPrefsStore.getTheme());
  },
};
