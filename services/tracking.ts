'use client';

import type {
  Attribution,
  ConsentRecord,
  JsonObject,
  TrackingEvent,
  TrackingSession,
  Visitor,
} from '@/types/database';
import {
  CONSENT_POLICY_VERSION,
  detectBrowser,
  detectDeviceType,
  hasAnyUtm,
  hasDifferentCampaign,
  inferSourceFromReferrer,
  isSessionExpired,
  parseUtmParams,
  sanitizeAttributionValue,
  type CatalogEventName,
} from '@/domain/tracking';
import { generateId, nowUtc } from '@/domain/ids';
import { localPrefsStore, type LocalUtmSnapshot } from '@/lib/db/local-storage';
import { localRepositories } from '@/repositories/local';

export interface ActiveTrackingContext {
  visitorId: string;
  sessionId: string;
  consentStatus: 'unknown' | 'granted' | 'denied';
  utm: LocalUtmSnapshot;
  referrer: string | null;
  landingUrl: string | null;
}

/**
 * Ensures the current browser has a persisted Visitor and active TrackingSession
 * (30-min inactivity window or new UTM campaign starts a fresh session).
 * Strictly client-side IndexedDB in Phase A; server endpoint in Phase B.
 */
export async function ensureVisitorAndSession(
  organizationId: string,
  options?: { url?: string; referrer?: string | null },
): Promise<ActiveTrackingContext> {
  const ts = nowUtc();
  const currentUrl =
    options?.url ?? (typeof window !== 'undefined' ? window.location.href : null);
  const currentReferrer =
    options?.referrer !== undefined
      ? options.referrer
      : typeof document !== 'undefined'
        ? document.referrer || null
        : null;
  const incomingUtm = parseUtmParams(currentUrl ?? '');
  const consentStatus = localPrefsStore.getConsentChoice(organizationId);
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const screenWidth = typeof window !== 'undefined' ? window.innerWidth : undefined;
  const deviceType = detectDeviceType(userAgent, screenWidth);
  const browser = detectBrowser(userAgent);

  // 1. Visitor (persistent across sessions per browser + org)
  let visitorId = localPrefsStore.getVisitorId(organizationId);
  let visitor: Visitor | undefined;
  if (visitorId) {
    visitor = await localRepositories.visitors.getById(organizationId, visitorId);
  }
  if (!visitor) {
    visitorId = visitorId ?? generateId();
    localPrefsStore.setVisitorId(organizationId, visitorId);
    visitor = await localRepositories.visitors.upsert({
      id: visitorId,
      organization_id: organizationId,
      first_seen_at: ts,
      last_seen_at: ts,
      contact_id: null,
      device_type: deviceType,
      country_approx: null,
      consent_status: consentStatus,
      created_at: ts,
      updated_at: ts,
    });
  } else {
    visitor = await localRepositories.visitors.upsert({
      ...visitor,
      last_seen_at: ts,
      device_type: visitor.device_type ?? deviceType,
      consent_status: consentStatus,
      updated_at: ts,
    });
  }

  // 2. Session (30-min timeout OR arrival with new UTM campaign)
  const storedSession = localPrefsStore.getSessionState(organizationId);
  const needsNewSession =
    !storedSession ||
    isSessionExpired(storedSession.lastActiveAt) ||
    hasDifferentCampaign(storedSession.utm, incomingUtm);

  let sessionId: string;
  let utm: LocalUtmSnapshot;
  let referrer: string | null;
  let landingUrl: string | null;

  if (needsNewSession) {
    sessionId = generateId();
    utm = incomingUtm;
    referrer = currentReferrer;
    landingUrl = currentUrl;

    await localRepositories.sessions.upsert({
      id: sessionId,
      organization_id: organizationId,
      visitor_id: visitor.id,
      started_at: ts,
      ended_at: ts,
      referrer,
      landing_url: landingUrl,
      utm_source: utm.utm_source,
      utm_medium: utm.utm_medium,
      utm_campaign: utm.utm_campaign,
      utm_term: utm.utm_term,
      utm_content: utm.utm_content,
      device_type: deviceType,
      browser,
      created_at: ts,
      updated_at: ts,
    });

    localPrefsStore.setSessionState(organizationId, {
      sessionId,
      startedAt: ts,
      lastActiveAt: ts,
      referrer,
      landingUrl,
      utm,
    });
  } else {
    sessionId = storedSession.sessionId;
    utm = hasAnyUtm(incomingUtm) ? incomingUtm : storedSession.utm;
    referrer = storedSession.referrer ?? currentReferrer;
    landingUrl = storedSession.landingUrl ?? currentUrl;

    const existingSession = await localRepositories.sessions.getById(organizationId, sessionId);
    if (existingSession) {
      await localRepositories.sessions.upsert({
        ...existingSession,
        ended_at: ts,
        updated_at: ts,
      });
    } else {
      await localRepositories.sessions.upsert({
        id: sessionId,
        organization_id: organizationId,
        visitor_id: visitor.id,
        started_at: storedSession.startedAt,
        ended_at: ts,
        referrer,
        landing_url: landingUrl,
        utm_source: utm.utm_source,
        utm_medium: utm.utm_medium,
        utm_campaign: utm.utm_campaign,
        utm_term: utm.utm_term,
        utm_content: utm.utm_content,
        device_type: deviceType,
        browser,
        created_at: storedSession.startedAt,
        updated_at: ts,
      });
    }

    localPrefsStore.setSessionState(organizationId, {
      ...storedSession,
      lastActiveAt: ts,
      utm,
      referrer,
      landingUrl,
    });
  }

  return {
    visitorId: visitor.id,
    sessionId,
    consentStatus,
    utm,
    referrer,
    landingUrl,
  };
}

export async function getAttributionSnapshotForOrg(
  organizationId: string,
  options?: { url?: string; referrer?: string | null },
): Promise<JsonObject> {
  const ctx = await ensureVisitorAndSession(organizationId, options);
  return {
    visitor_id: ctx.visitorId,
    session_id: ctx.sessionId,
    utm_source: ctx.utm.utm_source ?? inferSourceFromReferrer(ctx.referrer),
    utm_medium: ctx.utm.utm_medium,
    utm_campaign: ctx.utm.utm_campaign,
    utm_term: ctx.utm.utm_term,
    utm_content: ctx.utm.utm_content,
    referrer: ctx.referrer,
    landing_page: ctx.landingUrl,
  };
}

export interface TrackEventInput {
  organizationId: string;
  eventName: CatalogEventName | string;
  visitorId?: string | null;
  sessionId?: string | null;
  contactId?: string | null;
  url?: string | null;
  referrer?: string | null;
  cardId?: string | null;
  funnelId?: string | null;
  pageId?: string | null;
  elementId?: string | null;
  properties?: JsonObject;
  source?: 'client' | 'server';
  idempotencyKey?: string;
  skipAutoSession?: boolean;
}

/**
 * Centralized event ingestion with strict per-org idempotency deduplication.
 * Per PRD #26: tracking records on ALL plans; the plan only controls visibility.
 */
export async function trackEvent(input: TrackEventInput): Promise<TrackingEvent> {
  const ts = nowUtc();
  const url =
    input.url !== undefined
      ? input.url
      : typeof window !== 'undefined'
        ? window.location.href
        : null;
  const referrer =
    input.referrer !== undefined
      ? input.referrer
      : typeof document !== 'undefined'
        ? document.referrer || null
        : null;

  let visitorId = input.visitorId ?? null;
  let sessionId = input.sessionId ?? null;
  let utmProps: JsonObject = {};

  if (!input.skipAutoSession && (!visitorId || !sessionId) && input.source !== 'server') {
    const ctx = await ensureVisitorAndSession(input.organizationId, {
      url: url ?? undefined,
      referrer,
    });
    visitorId = visitorId ?? ctx.visitorId;
    sessionId = sessionId ?? ctx.sessionId;
    if (ctx.utm.utm_source) utmProps.utm_source = ctx.utm.utm_source;
    if (ctx.utm.utm_medium) utmProps.utm_medium = ctx.utm.utm_medium;
    if (ctx.utm.utm_campaign) utmProps.utm_campaign = ctx.utm.utm_campaign;
  }

  const key =
    input.idempotencyKey?.trim() ||
    `${input.eventName}:${sessionId ?? 'nosess'}:${input.pageId ?? input.cardId ?? 'global'}:${input.elementId ?? 'none'}:${generateId()}`;

  // Deduplicate by (organization_id, idempotency_key) per Annex A index rule
  const existingEvents = await localRepositories.trackingEvents.listByOrganization(
    input.organizationId,
  );
  const duplicate = existingEvents.find((e) => e.idempotency_key === key);
  if (duplicate) {
    return duplicate;
  }

  const event: TrackingEvent = {
    id: generateId(),
    organization_id: input.organizationId,
    event_name: input.eventName,
    visitor_id: visitorId,
    session_id: sessionId,
    contact_id: input.contactId ?? null,
    occurred_at: ts,
    url,
    referrer,
    card_id: input.cardId ?? null,
    funnel_id: input.funnelId ?? null,
    page_id: input.pageId ?? null,
    element_id: input.elementId ?? null,
    properties: {
      ...utmProps,
      ...(input.properties ?? {}),
    } as JsonObject,
    source: input.source ?? 'client',
    idempotency_key: key,
    created_at: ts,
    updated_at: ts,
  };

  return localRepositories.trackingEvents.upsert(event);
}

/**
 * Links an anonymous browser visitor with an identified Contact:
 * - Sets visitors.contact_id
 * - Backfills contact_id on prior anonymous tracking_events for that visitor
 * - Creates `first` attribution ONLY if none exists yet (NEVER overwritten!)
 * - Creates/updates `last` attribution on every conversion/identification
 */
export async function associateVisitorWithContact(params: {
  organizationId: string;
  contactId: string;
  visitorId?: string | null;
  sessionId?: string | null;
  attributionSnapshot?: JsonObject | null;
}): Promise<{ firstTouch: Attribution | null; lastTouch: Attribution | null }> {
  const { organizationId, contactId } = params;
  const ts = nowUtc();

  const ctx =
    params.visitorId && params.sessionId
      ? null
      : await ensureVisitorAndSession(organizationId);
  const visitorId = params.visitorId ?? ctx?.visitorId ?? null;
  const sessionId = params.sessionId ?? ctx?.sessionId ?? null;

  const [visitor, session, existingAttributions, orgEvents] = await Promise.all([
    visitorId ? localRepositories.visitors.getById(organizationId, visitorId) : Promise.resolve(undefined),
    sessionId ? localRepositories.sessions.getById(organizationId, sessionId) : Promise.resolve(undefined),
    localRepositories.attribution.listByOrganization(organizationId),
    localRepositories.trackingEvents.listByOrganization(organizationId),
  ]);

  if (visitor && visitor.contact_id !== contactId) {
    await localRepositories.visitors.upsert({
      ...visitor,
      contact_id: contactId,
      last_seen_at: ts,
      updated_at: ts,
    });
  }

  // Merge prior anonymous events from this visitor onto the identified contact
  if (visitorId) {
    const anonEvents = orgEvents.filter(
      (ev) => ev.visitor_id === visitorId && ev.contact_id === null,
    );
    await Promise.all(
      anonEvents.map((ev) =>
        localRepositories.trackingEvents.upsert({
          ...ev,
          contact_id: contactId,
          updated_at: ts,
        }),
      ),
    );
  }

  const snap = params.attributionSnapshot ?? {};
  const strProp = (k: string): string | null => {
    const v = snap[k];
    return typeof v === 'string' ? sanitizeAttributionValue(v) : null;
  };

  const resolvedReferrer =
    strProp('referrer') ??
    session?.referrer ??
    ctx?.referrer ??
    (typeof document !== 'undefined' ? sanitizeAttributionValue(document.referrer) : null);

  const resolvedSource =
    strProp('utm_source') ??
    strProp('source') ??
    session?.utm_source ??
    ctx?.utm.utm_source ??
    inferSourceFromReferrer(resolvedReferrer) ??
    'direct';

  const resolvedMedium =
    strProp('utm_medium') ??
    strProp('medium') ??
    session?.utm_medium ??
    ctx?.utm.utm_medium ??
    (resolvedSource === 'direct' ? 'none' : 'referral');

  const resolvedCampaign =
    strProp('utm_campaign') ??
    strProp('campaign') ??
    session?.utm_campaign ??
    ctx?.utm.utm_campaign ??
    null;

  const resolvedTerm =
    strProp('utm_term') ??
    strProp('term') ??
    session?.utm_term ??
    ctx?.utm.utm_term ??
    null;

  const resolvedContent =
    strProp('utm_content') ??
    strProp('content') ??
    session?.utm_content ??
    ctx?.utm.utm_content ??
    null;

  const resolvedLanding =
    strProp('landing_page') ??
    strProp('landing_url') ??
    session?.landing_url ??
    ctx?.landingUrl ??
    (typeof window !== 'undefined' ? sanitizeAttributionValue(window.location.pathname) : null);

  const contactAttributions = existingAttributions.filter((a) => a.contact_id === contactId);
  const existingFirst = contactAttributions.find((a) => a.touch_type === 'first') ?? null;
  const existingLast = contactAttributions.find((a) => a.touch_type === 'last') ?? null;

  // Rule (Anexo A §12): `first` touch is NEVER overwritten!
  let firstTouch = existingFirst;
  if (!firstTouch) {
    firstTouch = await localRepositories.attribution.upsert({
      id: generateId(),
      organization_id: organizationId,
      contact_id: contactId,
      touch_type: 'first',
      visitor_id: visitorId,
      session_id: sessionId,
      source: resolvedSource,
      medium: resolvedMedium,
      campaign: resolvedCampaign,
      term: resolvedTerm,
      content: resolvedContent,
      referrer: resolvedReferrer,
      landing_page: resolvedLanding,
      touched_at: session?.started_at ?? ts,
      created_at: ts,
      updated_at: ts,
    });
  }

  // `last` touch always updates with the latest conversion interaction
  const lastTouch = await localRepositories.attribution.upsert({
    id: existingLast?.id ?? generateId(),
    organization_id: organizationId,
    contact_id: contactId,
    touch_type: 'last',
    visitor_id: visitorId,
    session_id: sessionId,
    source: resolvedSource,
    medium: resolvedMedium,
    campaign: resolvedCampaign,
    term: resolvedTerm,
    content: resolvedContent,
    referrer: resolvedReferrer,
    landing_page: resolvedLanding,
    touched_at: ts,
    created_at: existingLast?.created_at ?? ts,
    updated_at: ts,
  });

  return { firstTouch, lastTouch };
}

export async function recordConsentDecision(params: {
  organizationId: string;
  granted: boolean;
  consentTypes?: Array<'analytics' | 'marketing'>;
  contactId?: string | null;
}): Promise<ConsentRecord[]> {
  const { organizationId, granted } = params;
  const ts = nowUtc();
  const nextStatus = granted ? 'granted' : 'denied';
  localPrefsStore.setConsentChoice(organizationId, nextStatus);

  const ctx = await ensureVisitorAndSession(organizationId);
  const visitor = await localRepositories.visitors.getById(organizationId, ctx.visitorId);
  if (visitor) {
    await localRepositories.visitors.upsert({
      ...visitor,
      consent_status: nextStatus,
      updated_at: ts,
    });
  }

  const types = params.consentTypes ?? ['analytics', 'marketing'];
  const created: ConsentRecord[] = [];
  for (const consentType of types) {
    const rec = await localRepositories.consentRecords.upsert({
      id: generateId(),
      organization_id: organizationId,
      visitor_id: ctx.visitorId,
      contact_id: params.contactId ?? visitor?.contact_id ?? null,
      consent_type: consentType,
      granted,
      policy_version: CONSENT_POLICY_VERSION,
      recorded_at: ts,
      created_at: ts,
      updated_at: ts,
    });
    created.push(rec);
  }
  return created;
}

export async function loadTrackingDataset(organizationId: string): Promise<{
  events: TrackingEvent[];
  visitors: Visitor[];
  sessions: TrackingSession[];
  attributions: Attribution[];
  consentRecords: ConsentRecord[];
}> {
  const [events, visitors, sessions, attributions, consentRecords] = await Promise.all([
    localRepositories.trackingEvents.listByOrganization(organizationId),
    localRepositories.visitors.listByOrganization(organizationId),
    localRepositories.sessions.listByOrganization(organizationId),
    localRepositories.attribution.listByOrganization(organizationId),
    localRepositories.consentRecords.listByOrganization(organizationId),
  ]);

  return {
    events: [...events].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    visitors: [...visitors].sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at)),
    sessions: [...sessions].sort((a, b) => b.started_at.localeCompare(a.started_at)),
    attributions: [...attributions].sort((a, b) => b.touched_at.localeCompare(a.touched_at)),
    consentRecords: [...consentRecords].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at)),
  };
}
