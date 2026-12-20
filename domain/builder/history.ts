import type { PageDocument, PageSettings } from './schema';

/**
 * Historial en memoria de sesión para Deshacer y Rehacer (Anexo C §13).
 * Vive únicamente durante la sesión de edición y no sustituye al historial
 * de versiones persistido (B4).
 */
export const MAX_HISTORY_STEPS = 50;
export const HISTORY_COALESCE_MS = 800;

export interface BuilderSnapshot {
  doc: PageDocument;
  settings: PageSettings;
  name: string;
  slug: string;
}

export interface HistoryState {
  past: BuilderSnapshot[];
  future: BuilderSnapshot[];
  lastGroupKey: string | null;
  lastTimestamp: number;
}

export function createInitialHistory(): HistoryState {
  return {
    past: [],
    future: [],
    lastGroupKey: null,
    lastTimestamp: 0,
  };
}

/**
 * Registra el snapshot ANTERIOR a un cambio en `past` y limpia `future`.
 * Si `groupKey` coincide con la última operación dentro de la ventana de
 * agrupamiento, fusiona ambos cambios en un solo paso de deshacer.
 */
export function recordHistorySnapshot(
  history: HistoryState,
  prevSnapshot: BuilderSnapshot,
  groupKey: string | null,
  nowMs: number,
): HistoryState {
  const canCoalesce =
    groupKey !== null &&
    history.lastGroupKey === groupKey &&
    nowMs - history.lastTimestamp <= HISTORY_COALESCE_MS &&
    history.past.length > 0;

  if (canCoalesce) {
    return {
      ...history,
      future: [],
      lastTimestamp: nowMs,
    };
  }

  const nextPast =
    history.past.length >= MAX_HISTORY_STEPS
      ? [...history.past.slice(history.past.length - MAX_HISTORY_STEPS + 1), prevSnapshot]
      : [...history.past, prevSnapshot];

  return {
    past: nextPast,
    future: [],
    lastGroupKey: groupKey,
    lastTimestamp: nowMs,
  };
}

export function undoHistory(
  history: HistoryState,
  currentSnapshot: BuilderSnapshot,
): { history: HistoryState; snapshot: BuilderSnapshot | null } {
  if (history.past.length === 0) {
    return { history, snapshot: null };
  }
  const previous = history.past[history.past.length - 1];
  const nextPast = history.past.slice(0, -1);
  const nextFuture =
    history.future.length >= MAX_HISTORY_STEPS
      ? [currentSnapshot, ...history.future.slice(0, MAX_HISTORY_STEPS - 1)]
      : [currentSnapshot, ...history.future];

  return {
    history: {
      past: nextPast,
      future: nextFuture,
      lastGroupKey: null,
      lastTimestamp: 0,
    },
    snapshot: previous,
  };
}

export function redoHistory(
  history: HistoryState,
  currentSnapshot: BuilderSnapshot,
): { history: HistoryState; snapshot: BuilderSnapshot | null } {
  if (history.future.length === 0) {
    return { history, snapshot: null };
  }
  const next = history.future[0];
  const nextFuture = history.future.slice(1);
  const nextPast =
    history.past.length >= MAX_HISTORY_STEPS
      ? [...history.past.slice(history.past.length - MAX_HISTORY_STEPS + 1), currentSnapshot]
      : [...history.past, currentSnapshot];

  return {
    history: {
      past: nextPast,
      future: nextFuture,
      lastGroupKey: null,
      lastTimestamp: 0,
    },
    snapshot: next,
  };
}
