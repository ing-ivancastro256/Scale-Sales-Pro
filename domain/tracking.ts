import type {
  Attribution,
  ConsentRecord,
  Contact,
  Funnel,
  FunnelPage,
  TrackingEvent,
  TrackingSession,
  VirtualCard,
  Visitor,
} from '@/types/database';
import type { LocalUtmSnapshot } from '@/lib/db/local-storage';

export const CONSENT_POLICY_VERSION = '2026-12-v1';
export const SESSION_TIMEOUT_MINUTES = 30;
export const ANONYMOUS_RETENTION_MONTHS = 24;

export const TRACKING_EVENT_CATALOG = [
  'card_viewed',
  'card_link_clicked',
  'page_viewed',
  'funnel_started',
  'video_progressed',
  'form_started',
  'form_submitted',
  'qualification_completed',
  'calendar_viewed',
  'appointment_booked',
  'appointment_cancelled',
  'appointment_attended',
  'button_clicked',
  'popup_opened',
  'countdown_expired',
  'contact_created',
  'opportunity_created',
  'activity_logged',
  'sale_won',
  'payment_received',
] as const;

export type CatalogEventName = (typeof TRACKING_EVENT_CATALOG)[number];

export function sanitizeAttributionValue(raw: string | null | undefined, maxLen = 120): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function parseUtmParams(urlOrSearch?: string): LocalUtmSnapshot {
  const empty: LocalUtmSnapshot = {
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    utm_term: null,
    utm_content: null,
  };
  if (!urlOrSearch) return empty;
  try {
    const queryIdx = urlOrSearch.indexOf('?');
    const search =
      queryIdx >= 0
        ? urlOrSearch.slice(queryIdx + 1)
        : urlOrSearch.startsWith('http')
          ? ''
          : urlOrSearch;
    if (!search) return empty;
    const params = new URLSearchParams(search);
    return {
      utm_source: sanitizeAttributionValue(params.get('utm_source')),
      utm_medium: sanitizeAttributionValue(params.get('utm_medium')),
      utm_campaign: sanitizeAttributionValue(params.get('utm_campaign')),
      utm_term: sanitizeAttributionValue(params.get('utm_term')),
      utm_content: sanitizeAttributionValue(params.get('utm_content')),
    };
  } catch {
    return empty;
  }
}

export function hasAnyUtm(utm: LocalUtmSnapshot): boolean {
  return Boolean(
    utm.utm_source || utm.utm_medium || utm.utm_campaign || utm.utm_term || utm.utm_content,
  );
}

export function hasDifferentCampaign(a: LocalUtmSnapshot, b: LocalUtmSnapshot): boolean {
  if (!hasAnyUtm(b)) return false;
  return (
    a.utm_source !== b.utm_source ||
    a.utm_medium !== b.utm_medium ||
    a.utm_campaign !== b.utm_campaign ||
    a.utm_term !== b.utm_term ||
    a.utm_content !== b.utm_content
  );
}

export function detectDeviceType(userAgent?: string, screenWidth?: number): string {
  const ua = (userAgent ?? '').toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod|blackberry|opera mini|iemobile/.test(ua)) return 'mobile';
  if (typeof screenWidth === 'number') {
    if (screenWidth > 0 && screenWidth < 768) return 'mobile';
    if (screenWidth >= 768 && screenWidth < 1024) return 'tablet';
  }
  return 'desktop';
}

export function detectBrowser(userAgent?: string): string {
  const ua = (userAgent ?? '').toLowerCase();
  if (!ua) return 'Unknown';
  if (ua.includes('edg/')) return 'Edge';
  if (ua.includes('opr/') || ua.includes('opera')) return 'Opera';
  if (ua.includes('chrome/')) return 'Chrome';
  if (ua.includes('firefox/')) return 'Firefox';
  if (ua.includes('safari/')) return 'Safari';
  return 'Other';
}

export function isSessionExpired(
  lastActiveAtIso: string,
  nowMs: number = Date.now(),
  timeoutMinutes: number = SESSION_TIMEOUT_MINUTES,
): boolean {
  const lastMs = Date.parse(lastActiveAtIso);
  if (!Number.isFinite(lastMs)) return true;
  return nowMs - lastMs > timeoutMinutes * 60 * 1000;
}

export function inferSourceFromReferrer(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  try {
    const parsed = new URL(referrer);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (!host) return null;
    if (host.includes('instagram')) return 'instagram';
    if (host.includes('facebook') || host === 'fb.com') return 'facebook';
    if (host.includes('linkedin')) return 'linkedin';
    if (host.includes('youtube') || host === 'youtu.be') return 'youtube';
    if (host.includes('tiktok')) return 'tiktok';
    if (host.includes('google')) return 'google';
    if (host.includes('whatsapp') || host === 'wa.me') return 'whatsapp';
    if (host.includes('twitter') || host === 'x.com') return 'x';
    return host;
  } catch {
    return null;
  }
}

export function buildUtmUrl(params: {
  baseUrl: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
}): string {
  const raw = params.baseUrl.trim();
  if (!raw) return '';
  try {
    const isAbsolute = /^https?:\/\//i.test(raw);
    const url = new URL(raw, 'https://placeholder.local');
    const setOrDel = (k: string, v?: string) => {
      const clean = sanitizeAttributionValue(v);
      if (clean) url.searchParams.set(k, clean);
      else url.searchParams.delete(k);
    };
    setOrDel('utm_source', params.utmSource);
    setOrDel('utm_medium', params.utmMedium);
    setOrDel('utm_campaign', params.utmCampaign);
    setOrDel('utm_content', params.utmContent);
    setOrDel('utm_term', params.utmTerm);
    return isAbsolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return raw;
  }
}

export interface ChannelAttributionStat {
  channel: string;
  medium: string;
  firstTouchCount: number;
  lastTouchCount: number;
  campaigns: string[];
}

export interface TrackingOverviewStats {
  totalEvents: number;
  uniqueVisitors: number;
  totalSessions: number;
  identifiedVisitors: number;
  attributedContacts: number;
  eventCounts: Array<{ eventName: string; count: number }>;
  channelStats: ChannelAttributionStat[];
  consentCounts: {
    granted: number;
    denied: number;
    unknown: number;
  };
}

export function computeTrackingOverview(params: {
  events: TrackingEvent[];
  visitors: Visitor[];
  sessions: TrackingSession[];
  attributions: Attribution[];
}): TrackingOverviewStats {
  const { events, visitors, sessions, attributions } = params;

  const eventMap = new Map<string, number>();
  for (const ev of events) {
    eventMap.set(ev.event_name, (eventMap.get(ev.event_name) ?? 0) + 1);
  }
  const eventCounts = Array.from(eventMap.entries())
    .map(([eventName, count]) => ({ eventName, count }))
    .sort((a, b) => b.count - a.count);

  const channelMap = new Map<string, { medium: string; first: number; last: number; campaigns: Set<string> }>();
  const attributedContactIds = new Set<string>();

  for (const attr of attributions) {
    attributedContactIds.add(attr.contact_id);
    const channel = attr.source?.trim().toLowerCase() || 'direct';
    const medium = attr.medium?.trim().toLowerCase() || 'none';
    const key = `${channel}::${medium}`;
    const entry = channelMap.get(key) ?? {
      medium,
      first: 0,
      last: 0,
      campaigns: new Set<string>(),
    };
    if (attr.touch_type === 'first') entry.first += 1;
    else entry.last += 1;
    if (attr.campaign) entry.campaigns.add(attr.campaign);
    channelMap.set(key, entry);
  }

  const channelStats: ChannelAttributionStat[] = Array.from(channelMap.entries())
    .map(([key, val]) => ({
      channel: key.split('::')[0] || 'direct',
      medium: val.medium,
      firstTouchCount: val.first,
      lastTouchCount: val.last,
      campaigns: Array.from(val.campaigns),
    }))
    .sort((a, b) => b.firstTouchCount + b.lastTouchCount - (a.firstTouchCount + a.lastTouchCount));

  const consentCounts = { granted: 0, denied: 0, unknown: 0 };
  for (const v of visitors) {
    consentCounts[v.consent_status] = (consentCounts[v.consent_status] ?? 0) + 1;
  }

  return {
    totalEvents: events.length,
    uniqueVisitors: visitors.length,
    totalSessions: sessions.length,
    identifiedVisitors: visitors.filter((v) => v.contact_id !== null).length,
    attributedContacts: attributedContactIds.size,
    eventCounts,
    channelStats,
    consentCounts,
  };
}

export interface ContactAttributionPair {
  contactId: string;
  contact: Contact | null;
  firstTouch: Attribution | null;
  lastTouch: Attribution | null;
}

export function buildContactAttributionPairs(
  attributions: Attribution[],
  contacts: Contact[],
): ContactAttributionPair[] {
  const contactMap = new Map(contacts.map((c) => [c.id, c]));
  const grouped = new Map<string, { first: Attribution | null; last: Attribution | null }>();

  for (const attr of attributions) {
    const entry = grouped.get(attr.contact_id) ?? { first: null, last: null };
    if (attr.touch_type === 'first') {
      if (!entry.first || attr.touched_at < entry.first.touched_at) {
        entry.first = attr;
      }
    } else if (!entry.last || attr.touched_at >= entry.last.touched_at) {
      entry.last = attr;
    }
    grouped.set(attr.contact_id, entry);
  }

  return Array.from(grouped.entries())
    .map(([contactId, pair]) => ({
      contactId,
      contact: contactMap.get(contactId) ?? null,
      firstTouch: pair.first,
      lastTouch: pair.last,
    }))
    .sort((a, b) => {
      const ta = a.lastTouch?.touched_at ?? a.firstTouch?.touched_at ?? '';
      const tb = b.lastTouch?.touched_at ?? b.firstTouch?.touched_at ?? '';
      return tb.localeCompare(ta);
    });
}

export interface JourneyStep {
  id: string;
  occurredAt: string;
  eventName: string;
  contextLabel: string | null;
  url: string | null;
  referrer: string | null;
  source: 'client' | 'server';
  elementId: string | null;
  utmSummary: string | null;
  properties: Record<string, unknown>;
}

export function buildCustomerJourney(params: {
  visitorId?: string | null;
  contactId?: string | null;
  events: TrackingEvent[];
  sessions: TrackingSession[];
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  virtualCards: VirtualCard[];
}): JourneyStep[] {
  const { visitorId, contactId, events, sessions, funnels, funnelPages, virtualCards } = params;
  if (!visitorId && !contactId) return [];

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const funnelMap = new Map(funnels.map((f) => [f.id, f.name]));
  const pageMap = new Map(funnelPages.map((p) => [p.id, p.name]));
  const cardMap = new Map(virtualCards.map((c) => [c.id, c.title]));

  const filtered = events.filter((ev) => {
    if (contactId && ev.contact_id === contactId) return true;
    if (visitorId && ev.visitor_id === visitorId) return true;
    return false;
  });

  return filtered
    .map((ev) => {
      const session = ev.session_id ? sessionMap.get(ev.session_id) : undefined;
      const utmParts = session
        ? [session.utm_source, session.utm_medium, session.utm_campaign].filter(Boolean)
        : [];
      const contextParts = [
        ev.card_id ? cardMap.get(ev.card_id) : null,
        ev.funnel_id ? funnelMap.get(ev.funnel_id) : null,
        ev.page_id ? pageMap.get(ev.page_id) : null,
      ].filter(Boolean);

      return {
        id: ev.id,
        occurredAt: ev.occurred_at,
        eventName: ev.event_name,
        contextLabel: contextParts.length > 0 ? contextParts.join(' · ') : null,
        url: ev.url,
        referrer: ev.referrer,
        source: ev.source,
        elementId: ev.element_id,
        utmSummary: utmParts.length > 0 ? utmParts.join(' / ') : null,
        properties: ev.properties ?? {},
      };
    })
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}

function escapeCsvCell(raw: unknown): string {
  const str = raw == null ? '' : String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildTrackingEventsCsv(
  events: TrackingEvent[],
  contacts: Contact[],
  sessions: TrackingSession[],
): string {
  const contactMap = new Map(contacts.map((c) => [c.id, c]));
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));

  const headers = [
    'occurred_at',
    'event_name',
    'source',
    'visitor_id',
    'session_id',
    'contact_name',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'url',
    'referrer',
    'element_id',
    'idempotency_key',
  ];

  const rows = events.map((ev) => {
    const contact = ev.contact_id ? contactMap.get(ev.contact_id) : null;
    const session = ev.session_id ? sessionMap.get(ev.session_id) : null;
    const contactName = contact
      ? contact.is_locked_by_plan
        ? 'Locked'
        : `${contact.first_name} ${contact.last_name}`.trim()
      : '';
    return [
      ev.occurred_at,
      ev.event_name,
      ev.source,
      ev.visitor_id ?? '',
      ev.session_id ?? '',
      contactName,
      session?.utm_source ?? '',
      session?.utm_medium ?? '',
      session?.utm_campaign ?? '',
      ev.url ?? '',
      ev.referrer ?? '',
      ev.element_id ?? '',
      ev.idempotency_key,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function summarizeConsentRecords(records: ConsentRecord[]): {
  analyticsGranted: number;
  analyticsDenied: number;
  marketingGranted: number;
  marketingDenied: number;
} {
  let analyticsGranted = 0;
  let analyticsDenied = 0;
  let marketingGranted = 0;
  let marketingDenied = 0;
  for (const r of records) {
    if (r.consent_type === 'analytics') {
      if (r.granted) analyticsGranted += 1;
      else analyticsDenied += 1;
    } else if (r.granted) {
      marketingGranted += 1;
    } else {
      marketingDenied += 1;
    }
  }
  return { analyticsGranted, analyticsDenied, marketingGranted, marketingDenied };
}
