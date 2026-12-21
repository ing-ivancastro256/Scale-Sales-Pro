import type {
  Activity,
  ActivityType,
  Contact,
  ContactStatus,
  Opportunity,
  PlanEntitlement,
  Sale,
  SalePayment,
  Tag,
} from '@/types/database';
import { evaluateNumericLimit } from './entitlements';

export const CONTACT_STATUSES: ContactStatus[] = [
  'new',
  'contacted',
  'qualified',
  'appointment_scheduled',
  'no_show',
  'won',
  'lost',
];

export const ACTIVITY_TYPES: ActivityType[] = [
  'call',
  'message',
  'meeting',
  'note',
  'task',
  'follow_up',
  'proposal',
];

export const PAYMENT_METHODS = [
  'transferencia',
  'tarjeta',
  'efectivo',
  'hotmart',
  'stripe',
  'otro',
] as const;

export const TAG_COLORS = [
  '#181818',
  '#475569',
  '#0F766E',
  '#1D4ED8',
  '#7C3AED',
  '#B45309',
  '#BE123C',
] as const;

export const DEFAULT_PIPELINE_STAGES = [
  { key: 'new', color: '#64748B', is_won: false, is_lost: false },
  { key: 'contacted', color: '#2563EB', is_won: false, is_lost: false },
  { key: 'qualified', color: '#7C3AED', is_won: false, is_lost: false },
  { key: 'appointment_scheduled', color: '#D97706', is_won: false, is_lost: false },
  { key: 'no_show', color: '#DC2626', is_won: false, is_lost: false },
  { key: 'won', color: '#059669', is_won: true, is_lost: false },
  { key: 'lost', color: '#475569', is_won: false, is_lost: true },
] as const;

export function formatCents(
  cents: number,
  currency: string = 'USD',
  locale: 'es' | 'en' = 'es',
): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currency.toUpperCase())
    ? currency.toUpperCase()
    : 'USD';
  try {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
    }).format(cents / 100);
  } catch {
    return `${safeCurrency} ${(cents / 100).toFixed(2)}`;
  }
}

export function isPaymentOverdue(payment: SalePayment, todayDateKey?: string): boolean {
  if (payment.status !== 'scheduled' || !payment.due_date) return false;
  const today = todayDateKey ?? new Date().toISOString().slice(0, 10);
  return payment.due_date.slice(0, 10) < today;
}

export interface SaleFinancials {
  paidCents: number;
  pendingCents: number;
  overdueCents: number;
  hasOverdue: boolean;
  derivedStatus: Sale['status'];
}

export function computeSaleFinancials(
  sale: Sale,
  payments: SalePayment[],
  todayDateKey?: string,
): SaleFinancials {
  if (sale.status === 'canceled') {
    return {
      paidCents: 0,
      pendingCents: 0,
      overdueCents: 0,
      hasOverdue: false,
      derivedStatus: 'canceled',
    };
  }

  const today = todayDateKey ?? new Date().toISOString().slice(0, 10);
  let paidCents = 0;
  let pendingCents = 0;
  let overdueCents = 0;
  let hasOverdue = false;

  for (const p of payments) {
    if (p.sale_id !== sale.id || p.status === 'void') continue;
    if (p.status === 'paid') {
      paidCents += p.amount_cents;
    } else if (p.status === 'scheduled') {
      pendingCents += p.amount_cents;
      if (isPaymentOverdue(p, today)) {
        overdueCents += p.amount_cents;
        hasOverdue = true;
      }
    }
  }

  // If no installments have been created yet, the full sale total is considered pending
  if (paidCents === 0 && pendingCents === 0 && sale.total_amount_cents > 0) {
    pendingCents = sale.total_amount_cents;
  }

  let derivedStatus: Sale['status'] = 'open';
  if (paidCents >= sale.total_amount_cents && sale.total_amount_cents > 0) {
    derivedStatus = 'paid';
  } else if (paidCents > 0) {
    derivedStatus = 'partial';
  }

  return { paidCents, pendingCents, overdueCents, hasOverdue, derivedStatus };
}

export interface CrmCurrencySummary {
  soldByCurrency: Record<string, number>;
  collectedByCurrency: Record<string, number>;
  pendingByCurrency: Record<string, number>;
  overdueByCurrency: Record<string, number>;
  openPipelineByCurrency: Record<string, number>;
  activeContactsCount: number;
  archivedContactsCount: number;
  lockedContactsCount: number;
}

function addCurrency(map: Record<string, number>, currency: string, amount: number): void {
  if (!amount) return;
  const key = (currency || 'USD').toUpperCase();
  map[key] = (map[key] ?? 0) + amount;
}

/**
 * Per Annex A §10: totals are strictly grouped by currency (no conversion in MVP),
 * sold = non-canceled sales, collected = paid installments, pending = scheduled unpaid,
 * overdue = scheduled unpaid with past due_date.
 */
export function computeCrmSummary(params: {
  contacts: Contact[];
  opportunities: Opportunity[];
  sales: Sale[];
  salePayments: SalePayment[];
  todayDateKey?: string;
}): CrmCurrencySummary {
  const { contacts, opportunities, sales, salePayments, todayDateKey } = params;
  const soldByCurrency: Record<string, number> = {};
  const collectedByCurrency: Record<string, number> = {};
  const pendingByCurrency: Record<string, number> = {};
  const overdueByCurrency: Record<string, number> = {};
  const openPipelineByCurrency: Record<string, number> = {};

  for (const opp of opportunities) {
    if (opp.status === 'open') {
      addCurrency(openPipelineByCurrency, opp.currency, opp.expected_amount_cents);
    }
  }

  for (const sale of sales) {
    if (sale.status === 'canceled') continue;
    addCurrency(soldByCurrency, sale.currency, sale.total_amount_cents);
    const fin = computeSaleFinancials(sale, salePayments, todayDateKey);
    addCurrency(collectedByCurrency, sale.currency, fin.paidCents);
    addCurrency(pendingByCurrency, sale.currency, fin.pendingCents);
    addCurrency(overdueByCurrency, sale.currency, fin.overdueCents);
  }

  return {
    soldByCurrency,
    collectedByCurrency,
    pendingByCurrency,
    overdueByCurrency,
    openPipelineByCurrency,
    activeContactsCount: contacts.filter((c) => !c.archived_at && !c.is_locked_by_plan).length,
    archivedContactsCount: contacts.filter((c) => Boolean(c.archived_at) && !c.is_locked_by_plan).length,
    lockedContactsCount: contacts.filter((c) => c.is_locked_by_plan).length,
  };
}

export function formatCurrencyTotals(
  totals: Record<string, number>,
  defaultCurrency: string,
  locale: 'es' | 'en',
): string {
  const entries = Object.entries(totals).filter(([, val]) => val !== 0);
  if (entries.length === 0) return formatCents(0, defaultCurrency, locale);
  return entries.map(([curr, val]) => formatCents(val, curr, locale)).join(' · ');
}

/**
 * Contact cap reconciliation rule (Annex A §10):
 * - All saved contacts count toward max_contacts, including archived ones.
 * - On upgrade: unlock oldest contacts first up to limit.
 * - On downgrade: lock newest contacts above limit without deleting anything.
 */
export function computeContactLockChanges(
  contacts: Contact[],
  entitlements: PlanEntitlement[],
): Array<{ contact: Contact; shouldBeLocked: boolean }> {
  const limitEval = evaluateNumericLimit(entitlements, 'max_contacts', contacts.length);
  const sortedOldestFirst = [...contacts].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const changes: Array<{ contact: Contact; shouldBeLocked: boolean }> = [];

  sortedOldestFirst.forEach((contact, index) => {
    const shouldBeLocked = !limitEval.isUnlimited && index >= (limitEval.limit ?? 0);
    if (contact.is_locked_by_plan !== shouldBeLocked) {
      changes.push({ contact, shouldBeLocked });
    }
  });

  return changes;
}

export function isActivityOverdue(activity: Activity, nowMs: number = Date.now()): boolean {
  if (activity.completed_at || !activity.due_at) return false;
  const dueMs = Date.parse(activity.due_at);
  return Number.isFinite(dueMs) && dueMs < nowMs;
}

function escapeCsvCell(raw: unknown): string {
  const str = raw == null ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildContactsCsv(
  contacts: Contact[],
  contactTagsMap: Map<string, Tag[]>,
): string {
  const headers = [
    'first_name',
    'last_name',
    'email',
    'phone',
    'company',
    'country',
    'status',
    'score',
    'source',
    'tags',
    'archived_at',
    'created_at',
  ];

  // Never export locked contacts' personal data!
  const rows = contacts
    .filter((c) => !c.is_locked_by_plan)
    .map((c) => {
      const tagNames = (contactTagsMap.get(c.id) ?? []).map((t) => t.name).join(' | ');
      return [
        c.first_name,
        c.last_name,
        c.email ?? '',
        c.phone ?? '',
        c.company ?? '',
        c.country ?? '',
        c.status,
        c.score,
        c.source ?? '',
        tagNames,
        c.archived_at ?? '',
        c.created_at,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

  return [headers.join(','), ...rows].join('\n');
}

export function getContactDisplayName(contact: Contact | null | undefined, lockedLabel: string): string {
  if (!contact) return '—';
  if (contact.is_locked_by_plan) return lockedLabel;
  const full = `${contact.first_name} ${contact.last_name}`.trim();
  return full || contact.email || contact.id.slice(0, 8);
}

export function splitAmountIntoInstallments(totalCents: number, count: number): number[] {
  const n = Math.max(1, Math.min(24, Math.floor(count)));
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + remainder : base));
}
