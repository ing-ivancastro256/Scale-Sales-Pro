'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Globe,
  Info,
  KeyRound,
  Mail,
  Play,
  Plug,
  RefreshCw,
  Send,
  Trash2,
  Video,
  Webhook,
  X,
} from 'lucide-react';
import type { CustomDomain, EmailTemplate } from '@/types/database';
import {
  API_KEY_SCOPES,
  INTEGRATION_CATALOG,
  OUTBOUND_WEBHOOK_EVENTS,
  VIDEO_EMBED_PROVIDERS,
  buildDnsRecords,
  renderEmailTemplatePreview,
  type IntegrationCatalogEntry,
  type IntegrationCategory,
} from '@/domain/integrations';
import { evaluateNumericLimit } from '@/domain/entitlements';
import {
  createCustomDomain,
  createOutboundWebhook,
  createSimulatedApiKey,
  deleteCustomDomain,
  deleteOutboundWebhook,
  loadIntegrationsDataset,
  resetEmailTemplateOverride,
  revokeApiKey,
  saveEmailTemplateOverride,
  saveIntegrationConfig,
  sendSimulatedTestEmail,
  testIntegrationConnection,
  toggleOutboundWebhook,
  updateCustomDomainTarget,
  verifyCustomDomainSimulated,
  type IntegrationsDataset,
} from '@/services/integrations';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type IntegrationsTab = 'connections' | 'domains' | 'emails' | 'automation';

interface IntegrationsViewProps {
  onDataChanged: () => Promise<void>;
  onGoToPlans: () => void;
}

function formatDate(iso: string | null | undefined, locale: 'es' | 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

export function IntegrationsView({ onDataChanged, onGoToPlans }: IntegrationsViewProps) {
  const { session, activeEntitlements, t, locale } = useApp();
  const it = t.integrations;
  const orgId = session?.organization.id ?? '';

  const [dataset, setDataset] = useState<IntegrationsDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<IntegrationsTab>('connections');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Provider configuration modal
  const [editingEntry, setEditingEntry] = useState<IntegrationCatalogEntry | null>(null);
  const [configDraft, setConfigDraft] = useState<Record<string, string>>({});

  // Domains state
  const [domainInput, setDomainInput] = useState('');
  const [targetType, setTargetType] = useState<'card' | 'funnel'>('funnel');
  const [targetId, setTargetId] = useState('');
  const [domainError, setDomainError] = useState<string | null>(null);
  const [domainToDelete, setDomainToDelete] = useState<CustomDomain | null>(null);

  // Email outbox & template override state
  const [testEmailTemplateKey, setTestEmailTemplateKey] = useState('appointment_confirmation');
  const [testEmailTo, setTestEmailTo] = useState(session?.user.email ?? '');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('appointment_confirmation');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('');

  // API keys & Webhooks state
  const [apiKeyName, setApiKeyName] = useState('');
  const [apiKeyScopes, setApiKeyScopes] = useState<string[]>(['contacts:read']);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookEvents, setWebhookEvents] = useState<string[]>(['contact_created', 'sale_won']);
  const [webhookError, setWebhookError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    void loadIntegrationsDataset(orgId)
      .then((loaded) => {
        if (!active) return;
        setDataset(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orgId]);

  const refresh = useCallback(async () => {
    if (!orgId) return;
    const loaded = await loadIntegrationsDataset(orgId);
    setDataset(loaded);
    await onDataChanged();
  }, [orgId, onDataChanged]);

  const domainQuota = useMemo(
    () =>
      evaluateNumericLimit(
        activeEntitlements,
        'max_custom_domains',
        dataset?.customDomains.length ?? 0,
      ),
    [activeEntitlements, dataset?.customDomains.length],
  );

  // Deduplicate email templates per template_key preferring org override in active locale
  const effectiveTemplates = useMemo(() => {
    const all = dataset?.emailTemplates ?? [];
    const keys = Array.from(new Set(all.map((tpl) => tpl.template_key)));
    return keys
      .map((key) => {
        const candidates = all.filter((tpl) => tpl.template_key === key);
        const orgLocale = candidates.find((c) => !c.is_system && c.locale === locale);
        const orgAny = candidates.find((c) => !c.is_system);
        const sysLocale = candidates.find((c) => c.is_system && c.locale === locale);
        const sysAny = candidates.find((c) => c.is_system);
        const chosen = orgLocale ?? orgAny ?? sysLocale ?? sysAny;
        const base = sysLocale ?? sysAny ?? chosen;
        return chosen && base ? { key, active: chosen, base } : null;
      })
      .filter((x): x is { key: string; active: EmailTemplate; base: EmailTemplate } => Boolean(x));
  }, [dataset?.emailTemplates, locale]);

  const currentTemplatePair = useMemo(
    () =>
      effectiveTemplates.find((p) => p.key === selectedTemplateKey) ?? effectiveTemplates[0] ?? null,
    [effectiveTemplates, selectedTemplateKey],
  );

  // Ensure valid default targetId for domains
  const effectiveTargetId = useMemo(() => {
    if (!dataset) return '';
    if (targetType === 'card') {
      return dataset.virtualCards.some((c) => c.id === targetId)
        ? targetId
        : dataset.virtualCards[0]?.id ?? '';
    }
    return dataset.funnels.some((f) => f.id === targetId)
      ? targetId
      : dataset.funnels[0]?.id ?? '';
  }, [dataset, targetType, targetId]);

  const openProviderConfig = (entry: IntegrationCatalogEntry) => {
    const existing = dataset?.integrations.find((i) => i.provider === entry.provider);
    const nextDraft: Record<string, string> = {};
    for (const f of entry.fields) {
      const raw = existing?.config?.[f.key];
      nextDraft[f.key] = typeof raw === 'string' ? raw : '';
    }
    setConfigDraft(nextDraft);
    setEditingEntry(entry);
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    await saveIntegrationConfig({
      organizationId: orgId,
      provider: editingEntry.provider,
      config: configDraft,
      connect: true,
    });
    setEditingEntry(null);
    await refresh();
    showToast(it.toasts.integrationSaved);
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setDomainError(null);
    if (!effectiveTargetId) {
      setDomainError(it.domains.errors.invalid);
      return;
    }
    const res = await createCustomDomain({
      organizationId: orgId,
      entitlements: activeEntitlements,
      rawDomain: domainInput,
      targetType,
      targetId: effectiveTargetId,
    });
    if (!res.ok) {
      setDomainError(
        res.reason === 'duplicate_domain'
          ? it.domains.errors.duplicate
          : res.reason === 'limit_reached'
            ? it.domains.errors.limit
            : it.domains.errors.invalid,
      );
      return;
    }
    setDomainInput('');
    await refresh();
    showToast(it.toasts.domainAdded);
  };

  const handleCopyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(it.domains.copiedToast);
    } catch {
      // ignore clipboard errors inside restricted iframe
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailTo.trim()) return;
    await sendSimulatedTestEmail({
      organizationId: orgId,
      templateKey: testEmailTemplateKey,
      toEmail: testEmailTo,
    });
    await refresh();
    showToast(it.toasts.emailSent);
  };

  const handleSelectTemplate = (key: string) => {
    setSelectedTemplateKey(key);
    const pair = effectiveTemplates.find((p) => p.key === key);
    if (pair) {
      setTplSubject(pair.active.subject);
      setTplBody(pair.active.body);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTemplatePair) return;
    await saveEmailTemplateOverride({
      organizationId: orgId,
      existing: currentTemplatePair.active,
      baseTemplate: currentTemplatePair.base,
      subject: tplSubject || currentTemplatePair.active.subject,
      body: tplBody || currentTemplatePair.active.body,
    });
    await refresh();
    showToast(it.toasts.templateSaved);
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyName.trim()) return;
    await createSimulatedApiKey({
      organizationId: orgId,
      name: apiKeyName,
      scopes: apiKeyScopes,
    });
    setApiKeyName('');
    await refresh();
    showToast(it.toasts.apiKeyCreated);
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWebhookError(null);
    const res = await createOutboundWebhook({
      organizationId: orgId,
      url: webhookUrl,
      events: webhookEvents,
    });
    if (!res.ok) {
      setWebhookError(it.automation.invalidUrlError);
      return;
    }
    setWebhookUrl('');
    await refresh();
    showToast(it.toasts.webhookCreated);
  };

  if (loading || !dataset) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-16 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
        <div className="h-72 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
      </div>
    );
  }

  const tabs: Array<{ id: IntegrationsTab; label: string; icon: typeof Plug }> = [
    { id: 'connections', label: it.tabs.connections, icon: Plug },
    { id: 'domains', label: it.tabs.domains, icon: Globe },
    { id: 'emails', label: it.tabs.emails, icon: Mail },
    { id: 'automation', label: it.tabs.automation, icon: Webhook },
  ];

  const categories: IntegrationCategory[] = ['email', 'calendar', 'pixels', 'automation'];
  const sampleVars: Record<string, string> = {
    contact_name: 'Ana Gómez',
    appointment_type: locale === 'es' ? 'Sesión de diagnóstico' : 'Discovery Call',
    starts_at: formatDate(new Date().toISOString(), locale),
    organization_name: session?.organization.name ?? 'Scale Sales Pro',
    meeting_url: 'https://meet.example.com/ssp-demo',
  };
  const activeSubjectPreview = renderEmailTemplatePreview(
    tplSubject || currentTemplatePair?.active.subject || '',
    sampleVars,
  );
  const activeBodyPreview = renderEmailTemplatePreview(
    tplBody || currentTemplatePair?.active.body || '',
    sampleVars,
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1.5">
        <span className="inline-flex w-fit items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[11.5px] font-semibold text-text-secondary">
          {it.badge}
        </span>
        <h1 className="text-[24px] font-semibold tracking-tight text-text-primary">{it.title}</h1>
        <p className="text-[13.5px] text-text-secondary max-w-3xl">{it.subtitle}</p>
      </div>

      {/* Simulation banner */}
      <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-text-secondary">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-text-primary" strokeWidth={1.6} />
        <span>{it.simulationBanner}</span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-border-subtle pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-control)] text-[13px] font-medium cursor-pointer transition-colors',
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

      {/* TAB: CONNECTIONS */}
      {tab === 'connections' && (
        <div className="flex flex-col gap-6">
          {categories.map((cat) => {
            const entries = INTEGRATION_CATALOG.filter((e) => e.category === cat);
            return (
              <section key={cat} className="flex flex-col gap-3">
                <h2 className="text-[15px] font-semibold text-text-primary">
                  {it.categories[cat]}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {entries.map((entry) => {
                    const record = dataset.integrations.find((i) => i.provider === entry.provider);
                    const connected = record?.status === 'connected';
                    const lastTested =
                      typeof record?.config?.last_tested_at === 'string'
                        ? record.config.last_tested_at
                        : null;
                    return (
                      <div
                        key={entry.provider}
                        className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col justify-between gap-4"
                      >
                        <div className="flex flex-col gap-2">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[14.5px] font-semibold text-text-primary">
                              {entry.name}
                            </span>
                            <span
                              className={cn(
                                'rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold shrink-0',
                                connected
                                  ? 'bg-emerald-600/10 text-delta-pos'
                                  : 'bg-surface-inset text-text-secondary',
                              )}
                            >
                              {connected ? it.statuses.connected : it.statuses.disconnected}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-text-secondary leading-relaxed">
                            {locale === 'es' ? entry.summaryEs : entry.summaryEn}
                          </p>
                          {entry.mvpPendingNote && (
                            <span className="inline-flex w-fit rounded-[var(--radius-pill)] bg-surface-panel border border-border-subtle px-2 py-0.5 text-[11px] text-text-muted">
                              {it.connections.mvpPendingBadge}
                            </span>
                          )}
                          {lastTested && (
                            <span className="text-[11.5px] text-text-muted tabular-nums">
                              {formatMessage(it.connections.lastTested, {
                                date: formatDate(lastTested, locale),
                              })}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-subtle">
                          <Button
                            size="sm"
                            variant={connected ? 'secondary' : 'primary'}
                            onClick={() => openProviderConfig(entry)}
                          >
                            {it.connections.configure}
                          </Button>
                          {connected && record && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  void testIntegrationConnection(record).then(async () => {
                                    await refresh();
                                    showToast(it.toasts.integrationTested);
                                  })
                                }
                              >
                                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                                {it.connections.test}
                              </Button>
                              <button
                                type="button"
                                onClick={() =>
                                  void saveIntegrationConfig({
                                    organizationId: orgId,
                                    provider: entry.provider,
                                    config: record.config,
                                    connect: false,
                                  }).then(async () => {
                                    await refresh();
                                    showToast(it.toasts.integrationDisconnected);
                                  })
                                }
                                className="text-[12px] font-medium text-text-secondary hover:text-danger cursor-pointer ml-auto"
                              >
                                {it.connections.disconnect}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Video embeds info card */}
          <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Video className="h-4.5 w-4.5 text-text-primary" strokeWidth={1.5} />
              <h2 className="text-[15px] font-semibold text-text-primary">
                {it.connections.videoTitle}
              </h2>
            </div>
            <p className="text-[13px] text-text-secondary">{it.connections.videoSubtitle}</p>
            <div className="flex flex-wrap gap-2">
              {VIDEO_EMBED_PROVIDERS.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] bg-surface-panel border border-border-subtle px-3 py-1 text-[12px] font-medium text-text-primary"
                >
                  <Play className="h-3 w-3" strokeWidth={1.6} />
                  {name}
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-1 text-[12px] text-text-muted pt-1">
              <span>{it.connections.videoPendingNote}</span>
              <span>{it.connections.scopePendingNote}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB: CUSTOM DOMAINS */}
      {tab === 'domains' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-subtle bg-surface-card px-3 py-1 text-[12px] font-medium text-text-secondary tabular-nums">
              {formatMessage(it.domains.quotaBadge, {
                used: dataset.customDomains.length,
                limit: domainQuota.isUnlimited ? '∞' : (domainQuota.limit ?? 0),
              })}
            </span>
            {!domainQuota.canAddMore && (
              <Button size="sm" variant="primary" onClick={onGoToPlans}>
                {it.domains.upgradeButton}
              </Button>
            )}
          </div>

          {domainQuota.limit === 0 && !domainQuota.isUnlimited ? (
            <div className="surface-card rounded-[var(--radius-card)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13.5px] text-text-secondary">{it.domains.quotaNone}</p>
              <Button size="sm" variant="primary" onClick={onGoToPlans}>
                {it.domains.upgradeButton}
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleAddDomain(e)}
              className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-3"
            >
              <h2 className="text-[14.5px] font-semibold text-text-primary">
                {it.domains.addTitle}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-center">
                <input
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder={it.domains.domainPlaceholder}
                  className="h-9 md:col-span-2 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                />
                <select
                  value={targetType}
                  onChange={(e) => {
                    setTargetType(e.target.value as 'card' | 'funnel');
                    setTargetId('');
                  }}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px]"
                >
                  <option value="funnel">{it.domains.targetFunnel}</option>
                  <option value="card">{it.domains.targetCard}</option>
                </select>
                <select
                  value={effectiveTargetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px]"
                >
                  {targetType === 'funnel'
                    ? dataset.funnels.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))
                      : dataset.virtualCards.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title || c.slug}
                          </option>
                        ))}
                </select>
              </div>
              {domainError && <p className="text-[12.5px] font-medium text-danger">{domainError}</p>}
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={!domainInput.trim() || !domainQuota.canAddMore}
                >
                  {it.domains.addAction}
                </Button>
              </div>
            </form>
          )}

          {dataset.customDomains.length === 0 ? (
            <div className="surface-card rounded-[var(--radius-card)] p-10 text-center flex flex-col items-center gap-2">
              <Globe className="h-6 w-6 text-text-muted" strokeWidth={1.5} />
              <h3 className="text-[14px] font-semibold text-text-primary">
                {it.domains.emptyTitle}
              </h3>
              <p className="text-[13px] text-text-secondary max-w-md">{it.domains.emptyBody}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {dataset.customDomains.map((d) => {
                const dnsRecords = buildDnsRecords(d.domain, d.verification_token);
                const targets =
                  d.target_type === 'funnel' ? dataset.funnels : dataset.virtualCards;
                return (
                  <div
                    key={d.id}
                    className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-semibold font-mono text-text-primary">
                          {d.domain}
                        </span>
                        <span
                          className={cn(
                            'rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold',
                            d.status === 'active' || d.status === 'verified'
                              ? 'bg-emerald-600/10 text-delta-pos'
                              : d.status === 'failed'
                                ? 'bg-red-600/10 text-danger'
                                : 'bg-surface-inset text-text-secondary',
                          )}
                        >
                          {it.statuses[d.status]}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={d.target_id}
                          onChange={(e) =>
                            void updateCustomDomainTarget({
                              domain: d,
                              targetType: d.target_type,
                              targetId: e.target.value,
                            }).then(async () => {
                              await refresh();
                              showToast(it.toasts.domainUpdated);
                            })
                          }
                          className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2 text-[12px]"
                        >
                          {targets.map((tg) => (
                            <option key={tg.id} value={tg.id}>
                              {'name' in tg ? tg.name : tg.title || tg.slug}
                            </option>
                          ))}
                        </select>
                        {d.status !== 'active' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              void verifyCustomDomainSimulated(d).then(async () => {
                                await refresh();
                                showToast(it.toasts.domainVerified);
                              })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                            {it.domains.verifyAction}
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDomainToDelete(d)}
                          className="p-1.5 text-text-muted hover:text-danger cursor-pointer"
                          aria-label={it.domains.deleteAction}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-[var(--radius-card)] bg-surface-panel p-3 flex flex-col gap-2">
                      <span className="text-[12px] font-semibold text-text-secondary">
                        {it.domains.dnsTitle}
                      </span>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[12px]">
                          <thead>
                            <tr className="text-text-muted">
                              <th className="py-1 pr-3">{it.domains.dnsType}</th>
                              <th className="py-1 pr-3">{it.domains.dnsHost}</th>
                              <th className="py-1 pr-3">{it.domains.dnsValue}</th>
                              <th className="py-1 text-right" />
                            </tr>
                          </thead>
                          <tbody className="font-mono text-text-primary">
                            {dnsRecords.map((rec) => (
                              <tr key={`${rec.type}-${rec.host}`}>
                                <td className="py-1 pr-3 font-semibold">{rec.type}</td>
                                <td className="py-1 pr-3">{rec.host}</td>
                                <td className="py-1 pr-3 break-all">{rec.value}</td>
                                <td className="py-1 text-right">
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyText(rec.value)}
                                    className="inline-flex items-center gap-1 font-sans text-[11.5px] text-text-secondary hover:text-text-primary cursor-pointer"
                                  >
                                    <Copy className="h-3 w-3" strokeWidth={1.6} />
                                    {it.domains.copyValue}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: EMAILS (Simulated Resend Outbox & Templates) */}
      {tab === 'emails' && (
        <div className="flex flex-col gap-5">
          {/* Send Test Email */}
          <form
            onSubmit={(e) => void handleSendTestEmail(e)}
            className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-3"
          >
            <h2 className="text-[15px] font-semibold text-text-primary">
              {it.emails.sendTestTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-end">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-text-secondary">
                  {it.emails.templateLabel}
                </label>
                <select
                  value={testEmailTemplateKey}
                  onChange={(e) => setTestEmailTemplateKey(e.target.value)}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px]"
                >
                  {effectiveTemplates.map((pair) => (
                    <option key={pair.key} value={pair.key}>
                      {pair.key}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-text-secondary">
                  {it.emails.recipientLabel}
                </label>
                <input
                  type="email"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder={it.emails.recipientPlaceholder}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                />
              </div>
              <Button type="submit" size="sm" variant="primary" disabled={!testEmailTo.trim()}>
                <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                {it.emails.sendAction}
              </Button>
            </div>
          </form>

          {/* Outbox */}
          <div className="surface-card rounded-[var(--radius-card)] overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {it.emails.outboxTitle}
              </h2>
            </div>
            {dataset.emailLog.length === 0 ? (
              <p className="p-6 text-[13px] text-text-secondary text-center">
                {it.emails.outboxEmpty}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-panel text-[12px] font-semibold text-text-secondary">
                      <th className="py-2.5 px-4">{it.emails.cols.template}</th>
                      <th className="py-2.5 px-4">{it.emails.cols.to}</th>
                      <th className="py-2.5 px-4">{it.emails.cols.status}</th>
                      <th className="py-2.5 px-4">{it.emails.cols.messageId}</th>
                      <th className="py-2.5 px-4 text-right">{it.emails.cols.date}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {dataset.emailLog.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-text-primary">
                          {log.template_key}
                        </td>
                        <td className="py-2.5 px-4 text-text-primary">{log.to_email}</td>
                        <td className="py-2.5 px-4">
                          <span className="rounded-[var(--radius-pill)] bg-emerald-600/10 text-delta-pos px-2 py-0.5 text-[11px] font-semibold">
                            {it.statuses[log.status]}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-text-secondary">
                          {log.provider_message_id ?? '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right text-text-secondary tabular-nums">
                          {formatDate(log.sent_at ?? log.created_at, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Email templates editor & preview */}
          {currentTemplatePair && (
            <div className="surface-card rounded-[var(--radius-card)] p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
              <form onSubmit={(e) => void handleSaveTemplate(e)} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[15px] font-semibold text-text-primary">
                    {it.emails.templatesTitle}
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {effectiveTemplates.map((pair) => (
                      <button
                        key={pair.key}
                        type="button"
                        onClick={() => handleSelectTemplate(pair.key)}
                        className={cn(
                          'h-7 px-2.5 rounded-[var(--radius-control)] text-[12px] font-mono cursor-pointer border',
                          currentTemplatePair.key === pair.key
                            ? 'bg-state-active border-border-strong text-text-primary font-semibold'
                            : 'bg-surface-card border-border-subtle text-text-secondary',
                        )}
                      >
                        {pair.key}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[12px]">
                  <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 font-semibold text-text-secondary">
                    {currentTemplatePair.active.is_system
                      ? it.emails.systemBadge
                      : it.emails.customBadge}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-text-secondary">
                    {it.emails.subjectLabel}
                  </label>
                  <input
                    type="text"
                    value={tplSubject || currentTemplatePair.active.subject}
                    onChange={(e) => setTplSubject(e.target.value)}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-text-secondary">
                    {it.emails.bodyLabel}
                  </label>
                  <textarea
                    rows={5}
                    value={tplBody || currentTemplatePair.active.body}
                    onChange={(e) => setTplBody(e.target.value)}
                    className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-card p-3 text-[13px] resize-y"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" variant="primary">
                    {it.emails.saveTemplate}
                  </Button>
                  {!currentTemplatePair.active.is_system && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void resetEmailTemplateOverride(orgId, currentTemplatePair.active.id).then(
                          async () => {
                            setTplSubject(currentTemplatePair.base.subject);
                            setTplBody(currentTemplatePair.base.body);
                            await refresh();
                            showToast(it.toasts.templateReset);
                          },
                        )
                      }
                    >
                      {it.emails.resetTemplate}
                    </Button>
                  )}
                </div>
              </form>

              <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-4 flex flex-col gap-3">
                <span className="text-[12px] font-semibold text-text-secondary">
                  {it.emails.previewLabel}
                </span>
                <div className="rounded-[var(--radius-card)] bg-surface-card border border-border-subtle p-4 flex flex-col gap-2">
                  <span className="text-[14px] font-semibold text-text-primary">
                    {activeSubjectPreview}
                  </span>
                  <div className="h-px bg-border-subtle" />
                  <p className="text-[13px] text-text-secondary whitespace-pre-wrap leading-relaxed">
                    {activeBodyPreview}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: API KEYS & OUTBOUND WEBHOOKS (Reserved Schema) */}
      {tab === 'automation' && (
        <div className="flex flex-col gap-5">
          <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12.5px] text-text-secondary">
            {it.automation.reservedBanner}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* API Keys */}
            <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4.5 w-4.5 text-text-primary" strokeWidth={1.5} />
                <h2 className="text-[15px] font-semibold text-text-primary">
                  {it.automation.apiKeysTitle}
                </h2>
              </div>
              <p className="text-[12px] text-text-muted">{it.automation.keySecurityNote}</p>

              <form onSubmit={(e) => void handleCreateApiKey(e)} className="flex flex-col gap-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={apiKeyName}
                    onChange={(e) => setApiKeyName(e.target.value)}
                    placeholder={it.automation.apiKeyNamePlaceholder}
                    className="h-9 flex-1 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                  />
                  <Button type="submit" size="sm" variant="primary" disabled={!apiKeyName.trim()}>
                    {it.automation.createKeyAction}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {API_KEY_SCOPES.map((scope) => {
                    const checked = apiKeyScopes.includes(scope);
                    return (
                      <label
                        key={scope}
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-mono text-text-secondary cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setApiKeyScopes((prev) =>
                              checked ? prev.filter((s) => s !== scope) : [...prev, scope],
                            )
                          }
                          className="accent-[var(--color-accent)]"
                        />
                        {scope}
                      </label>
                    );
                  })}
                </div>
              </form>

              {dataset.apiKeys.length === 0 ? (
                <p className="text-[13px] text-text-muted">{it.automation.noKeys}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {dataset.apiKeys.map((k) => (
                    <div
                      key={k.id}
                      className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-3 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-semibold text-text-primary truncate">{k.name}</span>
                        <span className="font-mono text-text-secondary">
                          ssp_live_••••••••{k.last4}
                        </span>
                      </div>
                      {k.revoked_at ? (
                        <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11px] font-semibold text-text-muted">
                          {it.statuses.revoked}
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            void revokeApiKey(k).then(async () => {
                              await refresh();
                              showToast(it.toasts.apiKeyRevoked);
                            })
                          }
                        >
                          {it.automation.revokeAction}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Outbound Webhooks */}
            <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <Webhook className="h-4.5 w-4.5 text-text-primary" strokeWidth={1.5} />
                <h2 className="text-[15px] font-semibold text-text-primary">
                  {it.automation.webhooksTitle}
                </h2>
              </div>

              <form onSubmit={(e) => void handleCreateWebhook(e)} className="flex flex-col gap-2.5">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder={it.automation.webhookUrlPlaceholder}
                    className="h-9 flex-1 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                  />
                  <Button type="submit" size="sm" variant="primary" disabled={!webhookUrl.trim()}>
                    {it.automation.addWebhookAction}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {OUTBOUND_WEBHOOK_EVENTS.map((ev) => {
                    const checked = webhookEvents.includes(ev);
                    return (
                      <label
                        key={ev}
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-mono text-text-secondary cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setWebhookEvents((prev) =>
                              checked ? prev.filter((x) => x !== ev) : [...prev, ev],
                            )
                          }
                          className="accent-[var(--color-accent)]"
                        />
                        {ev}
                      </label>
                    );
                  })}
                </div>
                {webhookError && <p className="text-[12px] text-danger">{webhookError}</p>}
              </form>

              {dataset.outboundWebhooks.length === 0 ? (
                <p className="text-[13px] text-text-muted">{it.automation.noWebhooks}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {dataset.outboundWebhooks.map((wh) => (
                    <div
                      key={wh.id}
                      className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-3 py-2.5 flex flex-col gap-2 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-text-primary truncate">
                          {wh.url}
                        </span>
                        <span
                          className={cn(
                            'rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold shrink-0',
                            wh.is_active
                              ? 'bg-emerald-600/10 text-delta-pos'
                              : 'bg-surface-inset text-text-secondary',
                          )}
                        >
                          {wh.is_active ? it.automation.activeLabel : it.automation.pausedLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] text-text-muted font-mono truncate">
                          {wh.events.join(', ')}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void toggleOutboundWebhook(wh).then(async () => {
                                await refresh();
                                showToast(it.toasts.webhookUpdated);
                              })
                            }
                            className="text-[12px] font-medium text-text-primary underline cursor-pointer"
                          >
                            {it.automation.toggleAction}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void deleteOutboundWebhook(orgId, wh.id).then(async () => {
                                await refresh();
                                showToast(it.toasts.webhookDeleted);
                              })
                            }
                            className="text-text-muted hover:text-danger cursor-pointer"
                            aria-label={it.automation.deleteAction}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer note */}
      <p className="text-[12px] text-text-muted">{it.nextBlockNote}</p>

      {/* Provider Config Modal (NO secret inputs) */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-semibold text-text-primary">{editingEntry.name}</h2>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                aria-label={t.common.close}
                className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-text-secondary cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {editingEntry.requiresServerSecret && (
              <p className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-3 text-[12px] text-text-secondary">
                {it.connections.secretNotice}
              </p>
            )}

            <form onSubmit={(e) => void handleSaveProvider(e)} className="flex flex-col gap-3">
              {editingEntry.fields.map((field) => (
                <div key={field.key} className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-text-secondary">
                    {it.fields[field.labelKey as keyof typeof it.fields] ?? field.labelKey}
                  </label>
                  <input
                    type={field.inputType}
                    value={configDraft[field.key] ?? ''}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditingEntry(null)}
                >
                  {t.common.cancel}
                </Button>
                <Button type="submit" size="sm" variant="primary">
                  {it.connections.connectAndSave}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(domainToDelete)}
        title={it.domains.deleteConfirmTitle}
        description={formatMessage(it.domains.deleteConfirmBody, {
          domain: domainToDelete?.domain ?? '',
        })}
        confirmLabel={it.domains.deleteAction}
        cancelLabel={t.common.cancel}
        destructive
        onCancel={() => setDomainToDelete(null)}
        onConfirm={() => {
          if (!domainToDelete) return;
          void deleteCustomDomain(orgId, domainToDelete.id).then(async () => {
            setDomainToDelete(null);
            await refresh();
            showToast(it.toasts.domainDeleted);
          });
        }}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-[var(--radius-control)] bg-accent text-text-inverse px-4 py-2.5 text-[13px] font-medium shadow-[var(--shadow-elevated)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
