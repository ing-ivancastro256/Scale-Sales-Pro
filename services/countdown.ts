'use client';

/**
 * Servicio dedicado para el inicio persistente de la cuenta regresiva en modo visitante.
 * Evita que los componentes del renderizador accedan directamente a localStorage.
 */

const PREFIX = 'ssp_cd_';

export function getEvergreenCountdownStart(key: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${key}`);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function setEvergreenCountdownStart(key: string, timestampMs: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, String(timestampMs));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function getOrInitEvergreenCountdownStart(key: string): number {
  const existing = getEvergreenCountdownStart(key);
  if (existing) return existing;
  const now = Date.now();
  setEvergreenCountdownStart(key, now);
  return now;
}
