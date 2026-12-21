'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Link2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AppointmentType,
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
import {
  ANONYMOUS_RETENTION_MONTHS,
  CONSENT_POLICY_VERSION,
  TRACKING_EVENT_CATALOG,
  buildContactAttributionPairs,
  buildCustomerJourney,
  buildTrackingEventsCsv,
  buildUtmUrl,
  computeTrackingOverview,
  summarizeConsentRecords,
} from '@/domain/tracking';
import { loadTrackingDataset } from '@/services/tracking';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type TrackingTab = 'events' | 'attribution' | 'journey' | 'consent';

interface TrackingViewProps {
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  virtualCards: VirtualCard[];
  appointmentTypes: AppointmentType[];
  contacts: Contact[];
  onDataChanged?: () => Promise<void>;
}

function formatDateTime(iso: string, locale: 'es' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function shortId(id: string | null | undefined): string {
  if (!id) return '—';
  return id.length > 10 ? `${id.slice(0, 8)}…` : id;
}

export function TrackingView({
  funnels,
  funnelPages,
  virtualCards,
  appointmentTypes,
  contacts,
  onDataChanged,
}: TrackingViewProps) {
  const { session, t, locale } = useApp();
  const orgId = session?.organization.id ?? '';
  const tr = t.tracking;

  const [tab, setTab] = useState<TrackingTab>('events');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [sessions, setSessions] = useState<TrackingSession[]>([]);
  const [attributions, setAttributions] = useState<Attribution[]>([]);
  const [consentRecords, setConsentRecords] = useState<ConsentRecord[]>([]);

  // Filters (Events tab)
  const [eventSearch, setEventSearch] = useState('');
  const [eventNameFilter, setEventNameFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'client' | 'server'>('all');
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  // Filters (Attribution tab)
  const [attrSearch, setAttrSearch] = useState('');

  // Customer Journey selector
  const [journeyMode, setJourneyMode] = useState<'contacts' | 'visitors'>('contacts');
  const [selectedJourneyId, setSelectedJourneyId] = useState<string>('');

  // UTM Builder modal
  const [utmOpen, setUtmOpen] = useState(false);
  const [utmTarget, setUtmTarget] = useState('');
  const [utmSource, setUtmSource] = useState('instagram');
  const [utmMedium, setUtmMedium] = useState('social');
  const [utmCampaign, setUtmCampaign] = useState('lanzamiento_q1');
  const [utmContent, setUtmContent] = useState('');
  const [utmTerm, setUtmTerm] = useState('');

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2800);
  }, []);

  const fetchAll = useCallback(async (isRefresh = false) => {
    if (!orgId) return;
    if (isRefresh) setRefreshing(true);
    try {
      const data = await loadTrackingDataset(orgId);
      setEvents(data.events);
      setVisitors(data.visitors);
      setSessions(data.sessions);
      setAttributions(data.attributions);
      setConsentRecords(data.consentRecords);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orgId]);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    void loadTrackingDataset(orgId)
      .then((data) => {
        if (!active) return;
        setEvents(data.events);
        setVisitors(data.visitors);
        setSessions(data.sessions);
        setAttributions(data.attributions);
        setConsentRecords(data.consentRecords);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId]);

  const handleRefresh = async () => {
    await fetchAll(true);
    if (onDataChanged) await onDataChanged();
  };

  const contactMap = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts]);
  const sessionMap = useMemo(() => new Map(sessions.map((s) => [s.id, s])), [sessions]);
  const funnelMap = useMemo(() => new Map(funnels.map((f) => [f.id, f])), [funnels]);
  const pageMap = useMemo(() => new Map(funnelPages.map((p) => [p.id, p])), [funnelPages]);
  const cardMap = useMemo(() => new Map(virtualCards.map((c) => [c.id, c])), [virtualCards]);

  const overview = useMemo(
    () => computeTrackingOverview({ events, visitors, sessions, attributions }),
    [events, visitors, sessions, attributions],
  );

  const eventNameOptions = useMemo(() => {
    const names = new Set<string>(TRACKING_EVENT_CATALOG);
    for (const ev of events) names.add(ev.event_name);
    return Array.from(names).sort();
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (eventNameFilter !== 'all' && ev.event_name !== eventNameFilter) return false;
      if (sourceFilter !== 'all' && ev.source !== sourceFilter) return false;
      if (!q) return true;
      const contact = ev.contact_id ? contactMap.get(ev.contact_id) : null;
      const contactStr = contact ? `${contact.first_name} ${contact.last_name} ${contact.email ?? ''}` : '';
      return (
        ev.event_name.toLowerCase().includes(q) ||
        (ev.url?.toLowerCase().includes(q) ?? false) ||
        (ev.visitor_id?.toLowerCase().includes(q) ?? false) ||
        ev.idempotency_key.toLowerCase().includes(q) ||
        contactStr.toLowerCase().includes(q)
      );
    });
  }, [events, eventNameFilter, sourceFilter, eventSearch, contactMap]);

  const attributionPairs = useMemo(
    () => buildContactAttributionPairs(attributions, contacts),
    [attributions, contacts],
  );

  const filteredAttributionPairs = useMemo(() => {
    const q = attrSearch.trim().toLowerCase();
    if (!q) return attributionPairs;
    return attributionPairs.filter((pair) => {
      const name = pair.contact
        ? `${pair.contact.first_name} ${pair.contact.last_name} ${pair.contact.email ?? ''}`
        : pair.contactId;
      const first = `${pair.firstTouch?.source ?? ''} ${pair.firstTouch?.medium ?? ''} ${pair.firstTouch?.campaign ?? ''}`;
      const last = `${pair.lastTouch?.source ?? ''} ${pair.lastTouch?.medium ?? ''} ${pair.lastTouch?.campaign ?? ''}`;
      return `${name} ${first} ${last}`.toLowerCase().includes(q);
    });
  }, [attributionPairs, attrSearch]);

  const anonymousVisitors = useMemo(
    () => visitors.filter((v) => v.contact_id === null),
    [visitors],
  );

  const activeJourneyId = useMemo(() => {
    if (journeyMode === 'contacts') {
      if (selectedJourneyId && contacts.some((c) => c.id === selectedJourneyId)) {
        return selectedJourneyId;
      }
      return attributionPairs[0]?.contactId ?? contacts[0]?.id ?? '';
    }
    if (selectedJourneyId && anonymousVisitors.some((v) => v.id === selectedJourneyId)) {
      return selectedJourneyId;
    }
    return anonymousVisitors[0]?.id ?? '';
  }, [journeyMode, selectedJourneyId, contacts, attributionPairs, anonymousVisitors]);

  const selectedContact =
    journeyMode === 'contacts' ? (contactMap.get(activeJourneyId) ?? null) : null;
  const selectedVisitor =
    journeyMode === 'visitors'
      ? (anonymousVisitors.find((v) => v.id === activeJourneyId) ?? null)
      : selectedContact?.visitor_id
        ? (visitors.find((v) => v.id === selectedContact.visitor_id) ?? null)
        : null;

  const selectedPair = useMemo(
    () =>
      journeyMode === 'contacts'
        ? (attributionPairs.find((p) => p.contactId === activeJourneyId) ?? null)
        : null,
    [journeyMode, attributionPairs, activeJourneyId],
  );

  const journeySteps = useMemo(
    () =>
      buildCustomerJourney({
        contactId: journeyMode === 'contacts' ? activeJourneyId : null,
        visitorId: journeyMode === 'visitors' ? activeJourneyId : selectedContact?.visitor_id ?? null,
        events,
        sessions,
        funnels,
        funnelPages,
        virtualCards,
      }),
    [journeyMode, activeJourneyId, selectedContact, events, sessions, funnels, funnelPages, virtualCards],
  );

  const consentSummary = useMemo(
    () => summarizeConsentRecords(consentRecords),
    [consentRecords],
  );

  // Build list of live shareable targets for UTM Link Builder
  const utmTargets = useMemo(() => {
    const items: Array<{ label: string; path: string }> = [];
    for (const card of virtualCards) {
      if (card.status === 'published') {
        items.push({ label: `${t.shell.nav.virtualCard}: ${card.title}`, path: `/card/${card.slug}` });
      }
    }
    for (const f of funnels) {
      const firstPage = funnelPages
        .filter((p) => p.funnel_id === f.id && p.status === 'published')
        .sort((a, b) => a.position - b.position)[0];
      if (firstPage) {
        items.push({
          label: `${t.shell.nav.funnels}: ${f.name} (${firstPage.name})`,
          path: `/preview/${f.slug}/${firstPage.slug}`,
        });
      }
    }
    for (const at of appointmentTypes) {
      if (at.is_active) {
        items.push({ label: `${t.shell.nav.calendar}: ${at.name}`, path: `/book/${at.slug}` });
      }
    }
    return items;
  }, [virtualCards, funnels, funnelPages, appointmentTypes, t.shell.nav]);

  const effectiveUtmTarget = utmTarget && utmTargets.some((i) => i.path === utmTarget)
    ? utmTarget
    : (utmTargets[0]?.path ?? '');

  const generatedUtmUrl = useMemo(() => {
    if (!effectiveUtmTarget) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return buildUtmUrl({
      baseUrl: `${origin}${effectiveUtmTarget}`,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
    });
  }, [effectiveUtmTarget, utmSource, utmMedium, utmCampaign, utmContent, utmTerm]);

  const handleCopyText = async (text: string, message: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(message);
    } catch {
      showToast(message);
    }
  };

  const handleExportCsv = () => {
    const csv = buildTrackingEventsCsv(filteredEvents, contacts, sessions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ssp-tracking-events-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(tr.events.csvExported);
  };

  const consentBadgeLabel = (status: Visitor['consent_status']) => {
    if (status === 'granted') return tr.consent.statusGranted;
    if (status === 'denied') return tr.consent.statusDenied;
    return tr.consent.statusUnknown;
  };

  const formatContext = (ev: TrackingEvent): string => {
    const parts = [
      ev.card_id ? cardMap.get(ev.card_id)?.title : null,
      ev.funnel_id ? funnelMap.get(ev.funnel_id)?.name : null,
      ev.page_id ? pageMap.get(ev.page_id)?.name : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : '—';
  };

  const formatContactName = (contact: Contact | null, fallbackLocked: string): string => {
    if (!contact) return tr.events.anonymous;
    if (contact.is_locked_by_plan) return fallbackLocked;
    const full = `${contact.first_name} ${contact.last_name}`.trim();
    return full || contact.email || shortId(contact.id);
  };

  const tabs: Array<{ id: TrackingTab; label: string; icon: typeof Activity }> = [
    { id: 'events', label: tr.tabs.events, icon: Activity },
    { id: 'attribution', label: tr.tabs.attribution, icon: GitBranch },
    { id: 'journey', label: tr.tabs.journey, icon: Link2 },
    { id: 'consent', label: tr.tabs.consent, icon: ShieldCheck },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="inline-flex items-center self-start rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[12px] font-semibold text-text-secondary">
            {tr.badge}
          </span>
          <h1 className="text-[28px] font-semibold tracking-tight text-text-primary leading-tight">
            {tr.title}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-2xl leading-relaxed">
            {tr.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            {tr.events.refresh}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setUtmOpen(true)}
          >
            <Link2 className="h-4 w-4" strokeWidth={1.5} />
            {tr.utmBuilder.openButton}
          </Button>
        </div>
      </div>

      {/* Note about tracking on all plans */}
      <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[13px] text-text-secondary">
        {tr.allPlansNote}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: tr.kpis.events, value: overview.totalEvents },
          { label: tr.kpis.visitors, value: overview.uniqueVisitors },
          { label: tr.kpis.sessions, value: overview.totalSessions },
          { label: tr.kpis.attributedContacts, value: overview.attributedContacts },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1"
          >
            <span className="text-[12px] font-medium text-text-secondary">{kpi.label}</span>
            <span className="text-[26px] font-semibold text-text-primary tabular-nums leading-tight">
              {loading ? '—' : kpi.value}
            </span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border-subtle pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 h-9 px-3.5 rounded-[var(--radius-control)] text-[13.5px] font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-state-active text-text-primary font-semibold'
                  : 'text-text-secondary hover:bg-state-hover hover:text-text-primary',
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab: Events */}
      {tab === 'events' && (
        <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search
                  className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder={tr.events.searchPlaceholder}
                  className="h-9 w-full rounded-[var(--radius-control)] bg-surface-inset pl-9 pr-3 text-[13px] text-text-primary placeholder:text-text-muted border border-transparent focus:border-border-strong"
                />
              </div>

              <select
                value={eventNameFilter}
                onChange={(e) => setEventNameFilter(e.target.value)}
                aria-label={tr.events.filterAllEvents}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
              >
                <option value="all">{tr.events.filterAllEvents}</option>
                {eventNameOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as 'all' | 'client' | 'server')}
                aria-label={tr.events.filterAllSources}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
              >
                <option value="all">{tr.events.filterAllSources}</option>
                <option value="client">{tr.events.sourceClient}</option>
                <option value="server">{tr.events.sourceServer}</option>
              </select>
            </div>

            <Button
              variant="secondary"
              size="sm"
              disabled={filteredEvents.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="h-4 w-4" strokeWidth={1.5} />
              {tr.events.exportCsv}
            </Button>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-border-subtle p-10 text-center flex flex-col gap-1.5">
              <p className="text-[15px] font-semibold text-text-primary">{tr.events.emptyTitle}</p>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto">
                {tr.events.emptyBody}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-text-secondary text-[12px]">
                      <th className="py-2.5 pr-3 font-semibold">{tr.events.cols.time}</th>
                      <th className="py-2.5 pr-3 font-semibold">{tr.events.cols.event}</th>
                      <th className="py-2.5 pr-3 font-semibold">{tr.events.cols.source}</th>
                      <th className="py-2.5 pr-3 font-semibold">{tr.events.cols.context}</th>
                      <th className="py-2.5 pr-3 font-semibold">{tr.events.cols.contact}</th>
                      <th className="py-2.5 pr-3 font-semibold">{tr.events.cols.utm}</th>
                      <th className="py-2.5 text-right font-semibold">{tr.events.cols.details}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {filteredEvents.slice(0, 120).map((ev) => {
                      const contact = ev.contact_id ? (contactMap.get(ev.contact_id) ?? null) : null;
                      const sess = ev.session_id ? sessionMap.get(ev.session_id) : undefined;
                      const utmLabel = sess
                        ? [sess.utm_source, sess.utm_campaign].filter(Boolean).join(' / ')
                        : '';
                      const expanded = expandedEventId === ev.id;
                      return (
                        <React.Fragment key={ev.id}>
                          <tr className="hover:bg-state-hover/50 transition-colors">
                            <td className="py-2.5 pr-3 text-text-secondary whitespace-nowrap tabular-nums">
                              {formatDateTime(ev.occurred_at, locale)}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[12px] font-mono font-medium text-text-primary">
                                {ev.event_name}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-text-secondary">
                              {ev.source === 'server' ? tr.events.sourceServer : tr.events.sourceClient}
                            </td>
                            <td className="py-2.5 pr-3 text-text-primary max-w-[220px] truncate">
                              {formatContext(ev)}
                            </td>
                            <td className="py-2.5 pr-3 text-text-primary">
                              <span className="inline-flex items-center gap-1">
                                {contact?.is_locked_by_plan && (
                                  <Lock className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.6} />
                                )}
                                <span>{formatContactName(contact, tr.events.lockedContact)}</span>
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-text-secondary">
                              {utmLabel || '—'}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setExpandedEventId(expanded ? null : ev.id)}
                                className="inline-flex items-center gap-1 text-[12px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                              >
                                <span>{expanded ? tr.events.hideDetails : tr.events.viewDetails}</span>
                                {expanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                                )}
                              </button>
                            </td>
                          </tr>
                          {expanded && (
                            <tr className="bg-surface-panel">
                              <td colSpan={7} className="p-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
                                  <div className="flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.visitorIdLabel}
                                    </span>
                                    <span className="font-mono text-text-primary break-all">
                                      {ev.visitor_id ?? '—'}
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.sessionIdLabel}
                                    </span>
                                    <span className="font-mono text-text-primary break-all">
                                      {ev.session_id ?? '—'}
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.idempotencyLabel}
                                    </span>
                                    <span className="font-mono text-text-primary break-all">
                                      {ev.idempotency_key}
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.elementLabel}
                                    </span>
                                    <span className="font-mono text-text-primary break-all">
                                      {ev.element_id ?? '—'}
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.urlLabel}
                                    </span>
                                    <span className="text-text-primary break-all">
                                      {ev.url ?? '—'}
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.referrerLabel}
                                    </span>
                                    <span className="text-text-primary break-all">
                                      {ev.referrer ?? '—'}
                                    </span>
                                  </div>
                                  <div className="md:col-span-2 flex flex-col gap-1">
                                    <span className="text-text-muted font-semibold">
                                      {tr.events.propertiesLabel}
                                    </span>
                                    <pre className="rounded-[var(--radius-control)] bg-surface-card border border-border-subtle p-2.5 text-[11.5px] font-mono text-text-primary overflow-x-auto">
                                      {JSON.stringify(ev.properties ?? {}, null, 2)}
                                    </pre>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[12px] text-text-muted">
                {formatMessage(tr.events.showingCount, {
                  shown: Math.min(filteredEvents.length, 120),
                  total: filteredEvents.length,
                })}
              </p>
            </>
          )}
        </div>
      )}

      {/* Tab: Attribution */}
      {tab === 'attribution' && (
        <div className="flex flex-col gap-5">
          <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[13px] text-text-secondary">
            {tr.attribution.ruleBanner}
          </div>

          <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
            <h2 className="text-[16px] font-semibold text-text-primary">
              {tr.attribution.channelsTitle}
            </h2>
            {overview.channelStats.length === 0 ? (
              <p className="text-[13px] text-text-secondary">{tr.attribution.channelsEmpty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-text-secondary text-[12px]">
                      <th className="py-2 pr-3 font-semibold">{tr.attribution.channelCol}</th>
                      <th className="py-2 pr-3 font-semibold">{tr.attribution.mediumCol}</th>
                      <th className="py-2 pr-3 font-semibold text-right">
                        {tr.attribution.firstTouchCol}
                      </th>
                      <th className="py-2 pr-3 font-semibold text-right">
                        {tr.attribution.lastTouchCol}
                      </th>
                      <th className="py-2 font-semibold">{tr.attribution.campaignsCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {overview.channelStats.map((ch) => (
                      <tr key={`${ch.channel}::${ch.medium}`}>
                        <td className="py-2.5 pr-3 font-semibold text-text-primary">
                          {ch.channel}
                        </td>
                        <td className="py-2.5 pr-3 text-text-secondary">{ch.medium}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-text-primary">
                          {ch.firstTouchCount}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-text-primary">
                          {ch.lastTouchCount}
                        </td>
                        <td className="py-2.5 text-text-secondary">
                          {ch.campaigns.length > 0 ? ch.campaigns.join(', ') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[16px] font-semibold text-text-primary">
                {tr.attribution.contactsTitle}
              </h2>
              <div className="relative w-full max-w-xs">
                <Search
                  className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={attrSearch}
                  onChange={(e) => setAttrSearch(e.target.value)}
                  placeholder={tr.attribution.searchPlaceholder}
                  className="h-9 w-full rounded-[var(--radius-control)] bg-surface-inset pl-9 pr-3 text-[13px] text-text-primary placeholder:text-text-muted border border-transparent focus:border-border-strong"
                />
              </div>
            </div>

            {filteredAttributionPairs.length === 0 ? (
              <p className="text-[13px] text-text-secondary">{tr.attribution.emptyContacts}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-text-secondary text-[12px]">
                      <th className="py-2 pr-3 font-semibold">{tr.attribution.contactCol}</th>
                      <th className="py-2 pr-3 font-semibold">{tr.attribution.firstCol}</th>
                      <th className="py-2 font-semibold">{tr.attribution.lastCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {filteredAttributionPairs.map((pair) => (
                      <tr key={pair.contactId}>
                        <td className="py-3 pr-3">
                          <div className="flex flex-col">
                            <span className="font-semibold text-text-primary inline-flex items-center gap-1">
                              {pair.contact?.is_locked_by_plan && (
                                <Lock className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.6} />
                              )}
                              {formatContactName(pair.contact, tr.attribution.lockedContact)}
                            </span>
                            {pair.contact && !pair.contact.is_locked_by_plan && pair.contact.email && (
                              <span className="text-[12px] text-text-secondary">
                                {pair.contact.email}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          {pair.firstTouch ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-text-primary">
                                {pair.firstTouch.source ?? tr.attribution.direct} /{' '}
                                {pair.firstTouch.medium ?? 'none'}
                              </span>
                              <span className="text-[12px] text-text-secondary">
                                {pair.firstTouch.campaign ?? '—'} ·{' '}
                                {formatDateTime(pair.firstTouch.touched_at, locale)}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3">
                          {pair.lastTouch ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-text-primary">
                                {pair.lastTouch.source ?? tr.attribution.direct} /{' '}
                                {pair.lastTouch.medium ?? 'none'}
                              </span>
                              <span className="text-[12px] text-text-secondary">
                                {pair.lastTouch.campaign ?? '—'} ·{' '}
                                {formatDateTime(pair.lastTouch.touched_at, locale)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[12px] text-text-muted">
                              {tr.attribution.noLastTouch}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Customer Journey */}
      {tab === 'journey' && (
        <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-[16px] font-semibold text-text-primary">{tr.journey.title}</h2>
              <p className="text-[13px] text-text-secondary">{tr.journey.subtitle}</p>
            </div>

            <div className="inline-flex rounded-[var(--radius-control)] border border-border-subtle p-0.5 bg-surface-panel">
              <button
                type="button"
                onClick={() => {
                  setJourneyMode('contacts');
                  setSelectedJourneyId('');
                }}
                className={cn(
                  'h-8 px-3 rounded-[6px] text-[12.5px] font-medium cursor-pointer transition-colors',
                  journeyMode === 'contacts'
                    ? 'bg-surface-card text-text-primary font-semibold'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {tr.journey.modeContacts}
              </button>
              <button
                type="button"
                onClick={() => {
                  setJourneyMode('visitors');
                  setSelectedJourneyId('');
                }}
                className={cn(
                  'h-8 px-3 rounded-[6px] text-[12.5px] font-medium cursor-pointer transition-colors',
                  journeyMode === 'visitors'
                    ? 'bg-surface-card text-text-primary font-semibold'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {tr.journey.modeVisitors}
              </button>
            </div>
          </div>

          <select
            value={activeJourneyId}
            onChange={(e) => setSelectedJourneyId(e.target.value)}
            aria-label={tr.journey.selectPlaceholder}
            className="h-10 max-w-md rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13.5px] text-text-primary"
          >
            <option value="">{tr.journey.selectPlaceholder}</option>
            {journeyMode === 'contacts'
              ? contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatContactName(c, tr.attribution.lockedContact)}
                  </option>
                ))
              : anonymousVisitors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {formatMessage(tr.journey.anonymousVisitorLabel, { id: shortId(v.id) })}
                  </option>
                ))}
          </select>

          {!activeJourneyId ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-border-subtle p-8 text-center flex flex-col gap-1">
              <p className="text-[14px] font-semibold text-text-primary">{tr.journey.emptyTitle}</p>
              <p className="text-[13px] text-text-secondary">{tr.journey.emptyBody}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Summary Card */}
              <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px]">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11.5px] font-semibold text-text-muted">
                    {journeyMode === 'contacts' ? tr.attribution.contactCol : tr.journey.modeVisitors}
                  </span>
                  <span className="font-semibold text-text-primary">
                    {journeyMode === 'contacts'
                      ? formatContactName(selectedContact, tr.attribution.lockedContact)
                      : formatMessage(tr.journey.anonymousVisitorLabel, {
                          id: shortId(activeJourneyId),
                        })}
                  </span>
                  {selectedVisitor && (
                    <span className="text-[12px] text-text-secondary">
                      {formatMessage(tr.journey.visitorMeta, {
                        device: selectedVisitor.device_type ?? '—',
                        consent: consentBadgeLabel(selectedVisitor.consent_status),
                      })}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-0.5">
                  <span className="text-[11.5px] font-semibold text-text-muted">
                    {tr.journey.firstTouchLabel}
                  </span>
                  <span className="font-medium text-text-primary">
                    {selectedPair?.firstTouch
                      ? `${selectedPair.firstTouch.source ?? tr.attribution.direct} / ${selectedPair.firstTouch.medium ?? 'none'}`
                      : tr.journey.noAttribution}
                  </span>
                  {selectedPair?.firstTouch?.campaign && (
                    <span className="text-[12px] text-text-secondary">
                      {selectedPair.firstTouch.campaign}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-0.5">
                  <span className="text-[11.5px] font-semibold text-text-muted">
                    {tr.journey.lastTouchLabel}
                  </span>
                  <span className="font-medium text-text-primary">
                    {selectedPair?.lastTouch
                      ? `${selectedPair.lastTouch.source ?? tr.attribution.direct} / ${selectedPair.lastTouch.medium ?? 'none'}`
                      : selectedPair?.firstTouch
                        ? tr.attribution.noLastTouch
                        : tr.journey.noAttribution}
                  </span>
                  {selectedPair?.lastTouch?.campaign && (
                    <span className="text-[12px] text-text-secondary">
                      {selectedPair.lastTouch.campaign}
                    </span>
                  )}
                </div>
              </div>

              {/* Chronological Timeline */}
              {journeySteps.length === 0 ? (
                <p className="text-[13px] text-text-secondary py-4">{tr.journey.noEvents}</p>
              ) : (
                <ol className="relative border-l border-border-subtle ml-3 flex flex-col gap-4 py-1">
                  {journeySteps.map((step) => (
                    <li key={step.id} className="ml-5 relative">
                      <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-text-primary" />
                      <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-3.5 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[12px] font-mono font-medium text-text-primary">
                            {step.eventName}
                          </span>
                          <span className="text-[12px] text-text-secondary tabular-nums">
                            {formatDateTime(step.occurredAt, locale)}
                          </span>
                        </div>
                        {step.contextLabel && (
                          <span className="text-[13px] font-medium text-text-primary">
                            {step.contextLabel}
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-[12px] text-text-secondary">
                          {step.utmSummary && <span>UTM: {step.utmSummary}</span>}
                          {step.url && <span className="truncate max-w-md">{step.url}</span>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab: Consent */}
      {tab === 'consent' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                {tr.consent.policyVersionLabel}
              </span>
              <span className="text-[16px] font-mono font-semibold text-text-primary">
                {CONSENT_POLICY_VERSION}
              </span>
            </div>
            <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                {tr.consent.summaryAnalytics}
              </span>
              <span className="text-[20px] font-semibold text-text-primary tabular-nums">
                {consentSummary.analyticsGranted} / {consentSummary.analyticsDenied}
              </span>
            </div>
            <div className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                {tr.consent.summaryMarketing}
              </span>
              <span className="text-[20px] font-semibold text-text-primary tabular-nums">
                {consentSummary.marketingGranted} / {consentSummary.marketingDenied}
              </span>
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-4 flex flex-col gap-1.5 text-[13px]">
            <span className="font-semibold text-text-primary">
              {tr.consent.retentionTitle} ({ANONYMOUS_RETENTION_MONTHS}m)
            </span>
            <p className="text-text-secondary leading-relaxed">{tr.consent.retentionBody}</p>
            <p className="text-[12px] text-text-muted leading-relaxed">{tr.consent.phaseBNote}</p>
          </div>

          <div className="surface-card rounded-[var(--radius-panel)] p-5 flex flex-col gap-4">
            <h2 className="text-[16px] font-semibold text-text-primary">{tr.consent.logTitle}</h2>
            {consentRecords.length === 0 ? (
              <p className="text-[13px] text-text-secondary">{tr.consent.emptyLog}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle text-text-secondary text-[12px]">
                      <th className="py-2 pr-3 font-semibold">{tr.consent.cols.date}</th>
                      <th className="py-2 pr-3 font-semibold">{tr.consent.cols.visitor}</th>
                      <th className="py-2 pr-3 font-semibold">{tr.consent.cols.type}</th>
                      <th className="py-2 pr-3 font-semibold">{tr.consent.cols.decision}</th>
                      <th className="py-2 font-semibold">{tr.consent.cols.policy}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {consentRecords.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2.5 pr-3 text-text-secondary tabular-nums whitespace-nowrap">
                          {formatDateTime(rec.recorded_at, locale)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[12px] text-text-primary">
                          {shortId(rec.visitor_id)}
                        </td>
                        <td className="py-2.5 pr-3 text-text-primary">
                          {tr.consent.types[rec.consent_type]}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-[11.5px] font-semibold',
                              rec.granted
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-surface-inset text-text-secondary',
                            )}
                          >
                            {rec.granted ? tr.consent.granted : tr.consent.denied}
                          </span>
                        </td>
                        <td className="py-2.5 font-mono text-[12px] text-text-secondary">
                          {rec.policy_version}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Next block note */}
      <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12.5px] text-text-secondary">
        {tr.nextBlockNote}
      </div>

      {/* UTM Builder Modal */}
      {utmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold text-text-primary">
                  {tr.utmBuilder.title}
                </h2>
                <p className="text-[13px] text-text-secondary">{tr.utmBuilder.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setUtmOpen(false)}
                className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover cursor-pointer text-text-secondary"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {utmTargets.length === 0 ? (
              <p className="text-[13px] text-text-secondary py-2">{tr.utmBuilder.emptyTargets}</p>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-text-secondary">
                    {tr.utmBuilder.targetLabel}
                  </label>
                  <select
                    value={effectiveUtmTarget}
                    onChange={(e) => setUtmTarget(e.target.value)}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
                  >
                    {utmTargets.map((item) => (
                      <option key={item.path} value={item.path}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-text-secondary">
                      {tr.utmBuilder.sourceLabel}
                    </label>
                    <input
                      type="text"
                      value={utmSource}
                      onChange={(e) => setUtmSource(e.target.value)}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-text-secondary">
                      {tr.utmBuilder.mediumLabel}
                    </label>
                    <input
                      type="text"
                      value={utmMedium}
                      onChange={(e) => setUtmMedium(e.target.value)}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-text-secondary">
                    {tr.utmBuilder.campaignLabel}
                  </label>
                  <input
                    type="text"
                    value={utmCampaign}
                    onChange={(e) => setUtmCampaign(e.target.value)}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-text-secondary">
                      {tr.utmBuilder.contentLabel}
                    </label>
                    <input
                      type="text"
                      value={utmContent}
                      onChange={(e) => setUtmContent(e.target.value)}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-text-secondary">
                      {tr.utmBuilder.termLabel}
                    </label>
                    <input
                      type="text"
                      value={utmTerm}
                      onChange={(e) => setUtmTerm(e.target.value)}
                      className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-text-secondary">
                    {tr.utmBuilder.previewLabel}
                  </span>
                  <div className="rounded-[var(--radius-control)] bg-surface-inset p-2.5 text-[12px] font-mono text-text-primary break-all">
                    {generatedUtmUrl}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button variant="secondary" size="sm" onClick={() => setUtmOpen(false)}>
                {t.common.close}
              </Button>
              {generatedUtmUrl && (
                <>
                  <a
                    href={generatedUtmUrl}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--radius-control)] border border-border-subtle text-[12.5px] font-medium text-text-primary hover:bg-state-hover"
                  >
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{tr.utmBuilder.openLink}</span>
                  </a>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleCopyText(generatedUtmUrl, tr.utmBuilder.copiedToast)}
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {tr.utmBuilder.copyButton}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-[var(--radius-control)] bg-accent text-text-inverse px-4 py-2.5 text-[13px] font-medium shadow-[var(--shadow-elevated)]">
          {toast}
        </div>
      )}
    </div>
  );
}
