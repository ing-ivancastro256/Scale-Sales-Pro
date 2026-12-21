'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity as ActivityIcon,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Lock,
  Plus,
  Search,
  Settings,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ContactStatus,
  CustomFieldDefinition,
  Opportunity,
  Sale,
} from '@/types/database';
import {
  CONTACT_STATUSES,
  DEFAULT_PIPELINE_STAGES,
  PAYMENT_METHODS,
  TAG_COLORS,
  buildContactsCsv,
  computeCrmSummary,
  computeSaleFinancials,
  formatCents,
  formatCurrencyTotals,
  getContactDisplayName,
  isActivityOverdue,
  isPaymentOverdue,
} from '@/domain/crm';
import { evaluateNumericLimit, hasFeatureEntitlement } from '@/domain/entitlements';
import {
  addSalePayment,
  cancelSale,
  createCustomFieldDefinition,
  createPipelineWithDefaultStages,
  createSavedView,
  createTag,
  deleteActivity,
  deleteCustomFieldDefinition,
  deleteSavedView,
  deleteTag,
  loadCrmDataset,
  loseOpportunity,
  markPaymentPaid,
  moveOpportunityToStage,
  reconcileOrgContactLocks,
  toggleActivityCompleted,
  voidSalePayment,
  winOpportunity,
  type CrmDataset,
} from '@/services/crm';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContactDetailDrawer } from './contact-detail-drawer';
import {
  CreateActivityModal,
  CreateContactModal,
  CreateDirectSaleModal,
  CreateOpportunityModal,
} from './crm-modals';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type CrmTab = 'contacts' | 'pipeline' | 'sales' | 'activities' | 'config';
type ActivityFilter = 'all' | 'pending' | 'overdue' | 'completed';

interface CrmViewProps {
  onDataChanged: () => Promise<void>;
  onGoToPlans: () => void;
}

function formatDateShort(iso: string | null | undefined, locale: 'es' | 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    dateStyle: 'medium',
  }).format(d);
}

function FeatureLockedCard({
  message,
  actionLabel,
  onUpgrade,
  title,
}: {
  title: string;
  message: string;
  actionLabel: string;
  onUpgrade: () => void;
}) {
  return (
    <div className="surface-card rounded-[var(--radius-card)] p-8 text-center flex flex-col items-center gap-3">
      <div className="h-10 w-10 rounded-full bg-surface-inset flex items-center justify-center text-text-muted">
        <Lock className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <div className="flex flex-col gap-1 max-w-md">
        <h3 className="text-[15px] font-semibold text-text-primary">{title}</h3>
        <p className="text-[13px] text-text-secondary">{message}</p>
      </div>
      <Button size="sm" variant="primary" onClick={onUpgrade}>
        {actionLabel}
      </Button>
    </div>
  );
}

export function CrmView({ onDataChanged, onGoToPlans }: CrmViewProps) {
  const { session, activeEntitlements, t, locale } = useApp();
  const ct = t.crm;
  const orgId = session?.organization.id ?? '';
  const defaultCurrency = session?.organization.default_currency ?? 'USD';

  // Primitive key representing max_contacts limit for safe effect dependency
  const maxContactsRuleKey = useMemo(() => {
    const ent = activeEntitlements.find((e) => e.key === 'max_contacts');
    if (!ent || ent.is_unlimited) return 'unlimited';
    return String(ent.value_int ?? 0);
  }, [activeEntitlements]);

  const canKanban = hasFeatureEntitlement(activeEntitlements, 'crm_kanban');
  const canNotesActivitiesTags = hasFeatureEntitlement(
    activeEntitlements,
    'crm_notes_activities_tags',
  );
  const canOpportunitiesSales = hasFeatureEntitlement(
    activeEntitlements,
    'crm_opportunities_sales',
  );
  const canPayments = hasFeatureEntitlement(activeEntitlements, 'crm_payments');
  const canMultiplePipelines = hasFeatureEntitlement(
    activeEntitlements,
    'crm_multiple_pipelines',
  );
  const canCustomFields = hasFeatureEntitlement(activeEntitlements, 'crm_custom_fields');
  const canSavedViews = hasFeatureEntitlement(activeEntitlements, 'crm_saved_views');

  const [dataset, setDataset] = useState<CrmDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<CrmTab>('contacts');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Contacts filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ContactStatus>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [archivedMode, setArchivedMode] = useState<'active' | 'archived'>('active');
  const [selectedViewId, setSelectedViewId] = useState<string>('');

  // Pipeline state
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('');
  const [newPipelineOpen, setNewPipelineOpen] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState('');

  // Sales state
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [saleToCancel, setSaleToCancel] = useState<Sale | null>(null);
  const [addingPaymentForSaleId, setAddingPaymentForSaleId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<string>('transferencia');
  const [payDueDate, setPayDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState('');

  // Activities state
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');

  // Config state
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState<string>(TAG_COLORS[0]);
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldEntity, setFieldEntity] = useState<'contact' | 'opportunity'>('contact');
  const [fieldType, setFieldType] = useState<CustomFieldDefinition['field_type']>('text');
  const [fieldOptions, setFieldOptions] = useState('');

  // Drawer & Modals
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [createContactOpen, setCreateContactOpen] = useState(false);
  const [createOppContactId, setCreateOppContactId] = useState<string | undefined>(undefined);
  const [createOppOpen, setCreateOppOpen] = useState(false);
  const [createSaleContactId, setCreateSaleContactId] = useState<string | undefined>(undefined);
  const [createSaleOpen, setCreateSaleOpen] = useState(false);
  const [createActivityContactId, setCreateActivityContactId] = useState<string | undefined>(
    undefined,
  );
  const [createActivityOpen, setCreateActivityOpen] = useState(false);
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [saveViewName, setSaveViewName] = useState('');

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
    void reconcileOrgContactLocks(orgId, activeEntitlements)
      .then(() => loadCrmDataset(orgId))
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
    // Re-reconcile contact locks whenever org or max_contacts limit changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, maxContactsRuleKey]);

  const refresh = useCallback(async () => {
    if (!orgId) return;
    await reconcileOrgContactLocks(orgId, activeEntitlements);
    const loaded = await loadCrmDataset(orgId);
    setDataset(loaded);
    await onDataChanged();
  }, [orgId, activeEntitlements, onDataChanged]);

  const contactsById = useMemo(() => {
    const map = new Map<string, CrmDataset['contacts'][number]>();
    for (const c of dataset?.contacts ?? []) {
      map.set(c.id, c);
    }
    return map;
  }, [dataset]);

  const contactTagsMap = useMemo(() => {
    const tagsById = new Map((dataset?.tags ?? []).map((tg) => [tg.id, tg]));
    const map = new Map<string, CrmDataset['tags']>();
    for (const link of dataset?.contactTags ?? []) {
      const tg = tagsById.get(link.tag_id);
      if (!tg) continue;
      const list = map.get(link.contact_id) ?? [];
      list.push(tg);
      map.set(link.contact_id, list);
    }
    return map;
  }, [dataset]);

  const summary = useMemo(() => {
    if (!dataset) {
      return {
        soldByCurrency: {},
        collectedByCurrency: {},
        pendingByCurrency: {},
        overdueByCurrency: {},
        openPipelineByCurrency: {},
        activeContactsCount: 0,
        archivedContactsCount: 0,
        lockedContactsCount: 0,
      };
    }
    return computeCrmSummary({
      contacts: dataset.contacts,
      opportunities: dataset.opportunities,
      sales: dataset.sales,
      salePayments: dataset.salePayments,
    });
  }, [dataset]);

  const quota = useMemo(
    () =>
      evaluateNumericLimit(
        activeEntitlements,
        'max_contacts',
        dataset?.contacts.length ?? 0,
      ),
    [activeEntitlements, dataset?.contacts.length],
  );

  // Strictly unlocked contacts for display and filtering
  const filteredContacts = useMemo(() => {
    if (!dataset) return [];
    const q = searchQuery.trim().toLowerCase();
    return dataset.contacts.filter((c) => {
      if (c.is_locked_by_plan) return false;
      if (archivedMode === 'active' && c.archived_at) return false;
      if (archivedMode === 'archived' && !c.archived_at) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (tagFilter !== 'all') {
        const tgList = contactTagsMap.get(c.id) ?? [];
        if (!tgList.some((tg) => tg.id === tagFilter)) return false;
      }
      if (q) {
        const hay = `${c.first_name} ${c.last_name} ${c.email ?? ''} ${c.company ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dataset, searchQuery, archivedMode, statusFilter, tagFilter, contactTagsMap]);

  const activePipeline = useMemo(() => {
    const list = dataset?.pipelines ?? [];
    return list.find((p) => p.id === selectedPipelineId) ?? list[0] ?? null;
  }, [dataset?.pipelines, selectedPipelineId]);

  const activeStages = useMemo(() => {
    if (!dataset || !activePipeline) return [];
    return dataset.pipelineStages
      .filter((s) => s.pipeline_id === activePipeline.id)
      .sort((a, b) => a.position - b.position);
  }, [dataset, activePipeline]);

  const filteredActivities = useMemo(() => {
    if (!dataset) return [];
    return dataset.activities.filter((a) => {
      if (activityFilter === 'completed') return Boolean(a.completed_at);
      if (activityFilter === 'pending') return !a.completed_at;
      if (activityFilter === 'overdue') return isActivityOverdue(a);
      return true;
    });
  }, [dataset, activityFilter]);

  const selectedContact = useMemo(() => {
    if (!selectedContactId || !dataset) return null;
    const found = dataset.contacts.find((c) => c.id === selectedContactId) ?? null;
    return found && !found.is_locked_by_plan ? found : null;
  }, [selectedContactId, dataset]);

  const contactSavedViews = useMemo(
    () => (dataset?.savedViews ?? []).filter((v) => v.entity_type === 'contact'),
    [dataset?.savedViews],
  );

  const handleApplySavedView = (viewId: string) => {
    setSelectedViewId(viewId);
    if (!viewId) {
      setSearchQuery('');
      setStatusFilter('all');
      setTagFilter('all');
      setArchivedMode('active');
      return;
    }
    const found = contactSavedViews.find((v) => v.id === viewId);
    if (!found) return;
    const f = found.filters;
    setSearchQuery(typeof f.query === 'string' ? f.query : '');
    setStatusFilter(
      typeof f.status === 'string' &&
        (f.status === 'all' || CONTACT_STATUSES.includes(f.status as ContactStatus))
        ? (f.status as 'all' | ContactStatus)
        : 'all',
    );
    setTagFilter(typeof f.tagId === 'string' ? f.tagId : 'all');
    setArchivedMode(f.archivedMode === 'archived' ? 'archived' : 'active');
  };

  const handleSaveView = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveViewName.trim() || !session) return;
    await createSavedView({
      organizationId: orgId,
      userId: session.user.id,
      entityType: 'contact',
      name: saveViewName,
      filters: {
        query: searchQuery,
        status: statusFilter,
        tagId: tagFilter,
        archivedMode,
      },
    });
    setSaveViewName('');
    setSaveViewOpen(false);
    await refresh();
    showToast(ct.toasts.viewSaved);
  };

  const handleExportCsv = () => {
    if (!dataset) return;
    const csv = buildContactsCsv(filteredContacts, contactTagsMap);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ssp-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(ct.toasts.csvExported);
  };

  const handleCreatePipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPipelineName.trim()) return;
    const stageNames: Record<string, string> = {};
    for (const st of DEFAULT_PIPELINE_STAGES) {
      stageNames[st.key] = ct.statuses[st.key as ContactStatus];
    }
    const { pipeline } = await createPipelineWithDefaultStages(
      orgId,
      newPipelineName,
      stageNames,
    );
    setNewPipelineName('');
    setNewPipelineOpen(false);
    setSelectedPipelineId(pipeline.id);
    await refresh();
    showToast(ct.toasts.pipelineCreated);
  };

  const handleMoveStage = async (opp: Opportunity, direction: -1 | 1) => {
    const idx = activeStages.findIndex((s) => s.id === opp.stage_id);
    const target = activeStages[idx + direction];
    if (!target) return;
    await moveOpportunityToStage({ opportunity: opp, targetStage: target });
    await refresh();
    showToast(target.is_won ? ct.toasts.oppWon : target.is_lost ? ct.toasts.oppLost : ct.toasts.stageMoved);
  };

  const handleWinOpp = async (opp: Opportunity) => {
    const wonStage = activeStages.find((s) => s.is_won);
    await winOpportunity({ opportunity: opp, wonStageId: wonStage?.id ?? opp.stage_id });
    await refresh();
    showToast(ct.toasts.oppWon);
  };

  const handleLoseOpp = async (opp: Opportunity) => {
    const lostStage = activeStages.find((s) => s.is_lost);
    await loseOpportunity(opp, lostStage?.id ?? opp.stage_id);
    await refresh();
    showToast(ct.toasts.oppLost);
  };

  const handleAddPayment = async (e: React.FormEvent, sale: Sale) => {
    e.preventDefault();
    const parsed = Number(payAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    await addSalePayment({
      sale,
      amountCents: Math.round(parsed * 100),
      method: payMethod,
      dueDate: payDueDate,
      notes: payNotes,
    });
    setPayAmount('');
    setPayNotes('');
    setAddingPaymentForSaleId(null);
    await refresh();
    showToast(ct.toasts.paymentAdded);
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;
    await createTag(orgId, tagName, tagColor);
    setTagName('');
    await refresh();
    showToast(ct.toasts.tagCreated);
  };

  const handleCreateCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldLabel.trim()) return;
    const options =
      fieldType === 'select'
        ? fieldOptions
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    await createCustomFieldDefinition({
      organizationId: orgId,
      entityType: fieldEntity,
      label: fieldLabel,
      fieldType,
      options,
    });
    setFieldLabel('');
    setFieldOptions('');
    await refresh();
    showToast(ct.toasts.fieldCreated);
  };

  if (loading || !dataset) {
    return (
      <div className="flex flex-col gap-4">
        <div className="h-16 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-[var(--radius-card)] bg-surface-panel animate-pulse" />
      </div>
    );
  }

  const tabs: Array<{ id: CrmTab; label: string; icon: typeof Users }> = [
    { id: 'contacts', label: ct.tabs.contacts, icon: Users },
    { id: 'pipeline', label: ct.tabs.pipeline, icon: TrendingUp },
    { id: 'sales', label: ct.tabs.sales, icon: Wallet },
    { id: 'activities', label: ct.tabs.activities, icon: ActivityIcon },
    { id: 'config', label: ct.tabs.config, icon: Settings },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2.5 py-0.5 text-[11.5px] font-semibold text-text-secondary">
              {ct.badge}
            </span>
            <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-subtle bg-surface-card px-2.5 py-0.5 text-[11.5px] font-medium text-text-secondary tabular-nums">
              {quota.isUnlimited
                ? formatMessage(ct.quotaUnlimited, { used: dataset.contacts.length })
                : formatMessage(ct.quotaBadge, {
                    used: dataset.contacts.length,
                    limit: quota.limit ?? 0,
                  })}
            </span>
          </div>
          <h1 className="text-[24px] font-semibold tracking-tight text-text-primary">
            {ct.title}
          </h1>
          <p className="text-[13.5px] text-text-secondary max-w-2xl">{ct.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            {ct.actions.exportCsv}
          </Button>
          {canOpportunitiesSales && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCreateSaleContactId(undefined);
                setCreateSaleOpen(true);
              }}
            >
              <Wallet className="h-3.5 w-3.5" strokeWidth={1.5} />
              {ct.actions.newDirectSale}
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => setCreateContactOpen(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            {ct.actions.newContact}
          </Button>
        </div>
      </div>

      {/* Locked Contacts Banner (Count ONLY — zero PII exposure) */}
      {summary.lockedContactsCount > 0 && (
        <div className="rounded-[var(--radius-card)] border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" strokeWidth={1.7} />
            <div className="flex flex-col gap-0.5">
              <span className="text-[13.5px] font-semibold text-amber-950 dark:text-amber-200">
                {formatMessage(ct.lockedBannerTitle, { count: summary.lockedContactsCount })}
              </span>
              <span className="text-[12.5px] text-amber-900/80 dark:text-amber-300/85">
                {ct.lockedBannerBody}
              </span>
            </div>
          </div>
          <Button size="sm" variant="primary" onClick={onGoToPlans} className="shrink-0">
            {ct.upgradeButton}
          </Button>
        </div>
      )}

      {/* Financial KPIs (strictly grouped by currency — no conversion) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          {
            label: ct.kpis.sold,
            value: formatCurrencyTotals(summary.soldByCurrency, defaultCurrency, locale),
          },
          {
            label: ct.kpis.collected,
            value: formatCurrencyTotals(summary.collectedByCurrency, defaultCurrency, locale),
          },
          {
            label: ct.kpis.pending,
            value: formatCurrencyTotals(summary.pendingByCurrency, defaultCurrency, locale),
          },
          {
            label: ct.kpis.overdue,
            value: formatCurrencyTotals(summary.overdueByCurrency, defaultCurrency, locale),
            danger: Object.values(summary.overdueByCurrency).some((v) => v > 0),
          },
          {
            label: ct.kpis.openPipeline,
            value: formatCurrencyTotals(summary.openPipelineByCurrency, defaultCurrency, locale),
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="surface-card rounded-[var(--radius-card)] p-4 flex flex-col gap-1"
          >
            <span className="text-[12px] font-medium text-text-secondary">{kpi.label}</span>
            <span
              className={cn(
                'text-[17px] font-semibold tabular-nums leading-snug break-words',
                kpi.danger ? 'text-danger' : 'text-text-primary',
              )}
            >
              {kpi.value}
            </span>
          </div>
        ))}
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
                'inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-control)] text-[13px] font-medium transition-colors cursor-pointer',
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

      {/* TAB: CONTACTS */}
      {tab === 'contacts' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search
                  className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ct.contacts.searchPlaceholder}
                  className="h-9 w-full rounded-[var(--radius-control)] border border-border-subtle bg-surface-card pl-9 pr-3 text-[13px] text-text-primary"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ContactStatus)}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
              >
                <option value="all">{ct.contacts.filterAllStatuses}</option>
                {CONTACT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {ct.statuses[st]}
                  </option>
                ))}
              </select>

              {canNotesActivitiesTags && dataset.tags.length > 0 && (
                <select
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
                >
                  <option value="all">{ct.contacts.filterAllTags}</option>
                  {dataset.tags.map((tg) => (
                    <option key={tg.id} value={tg.id}>
                      {tg.name}
                    </option>
                  ))}
                </select>
              )}

              {canSavedViews && (
                <>
                  <select
                    value={selectedViewId}
                    onChange={(e) => handleApplySavedView(e.target.value)}
                    aria-label={ct.contacts.savedViewsLabel}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px] text-text-primary"
                  >
                    <option value="">{ct.contacts.allViews}</option>
                    {contactSavedViews.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSaveViewOpen(true)}
                  >
                    <Bookmark className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {ct.actions.saveView}
                  </Button>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 bg-surface-inset p-1 rounded-[var(--radius-control)] shrink-0">
              <button
                type="button"
                onClick={() => setArchivedMode('active')}
                className={cn(
                  'h-7 px-3 rounded-[var(--radius-control)] text-[12px] font-medium cursor-pointer tabular-nums',
                  archivedMode === 'active'
                    ? 'bg-surface-card text-text-primary font-semibold shadow-xs'
                    : 'text-text-secondary',
                )}
              >
                {formatMessage(ct.contacts.showActive, { count: summary.activeContactsCount })}
              </button>
              <button
                type="button"
                onClick={() => setArchivedMode('archived')}
                className={cn(
                  'h-7 px-3 rounded-[var(--radius-control)] text-[12px] font-medium cursor-pointer tabular-nums',
                  archivedMode === 'archived'
                    ? 'bg-surface-card text-text-primary font-semibold shadow-xs'
                    : 'text-text-secondary',
                )}
              >
                {formatMessage(ct.contacts.showArchived, { count: summary.archivedContactsCount })}
              </button>
            </div>
          </div>

          {archivedMode === 'archived' && (
            <p className="text-[12px] text-text-muted">{ct.contacts.archivedNote}</p>
          )}

          {filteredContacts.length === 0 ? (
            <div className="surface-card rounded-[var(--radius-card)] p-10 text-center flex flex-col items-center gap-2">
              <Users className="h-6 w-6 text-text-muted" strokeWidth={1.5} />
              <h3 className="text-[14px] font-semibold text-text-primary">
                {ct.contacts.emptyTitle}
              </h3>
              <p className="text-[13px] text-text-secondary max-w-md">{ct.contacts.emptyBody}</p>
            </div>
          ) : (
            <div className="surface-card rounded-[var(--radius-card)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-panel text-[12px] font-semibold text-text-secondary">
                      <th className="py-2.5 px-4">{ct.contacts.cols.contact}</th>
                      <th className="py-2.5 px-4">{ct.contacts.cols.status}</th>
                      <th className="py-2.5 px-4">{ct.contacts.cols.score}</th>
                      <th className="py-2.5 px-4">{ct.contacts.cols.source}</th>
                      <th className="py-2.5 px-4">{ct.contacts.cols.tags}</th>
                      <th className="py-2.5 px-4 text-right">{ct.contacts.cols.lastActivity}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-[13px]">
                    {filteredContacts.map((contact) => {
                      const tgList = contactTagsMap.get(contact.id) ?? [];
                      return (
                        <tr
                          key={contact.id}
                          onClick={() => setSelectedContactId(contact.id)}
                          className="hover:bg-state-hover cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex flex-col">
                              <span className="font-semibold text-text-primary">
                                {`${contact.first_name} ${contact.last_name}`.trim() ||
                                  contact.email ||
                                  contact.id.slice(0, 8)}
                              </span>
                              <span className="text-[12px] text-text-secondary">
                                {contact.email || contact.phone || contact.company || '—'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11.5px] font-semibold text-text-primary">
                              {ct.statuses[contact.status]}
                            </span>
                          </td>
                          <td className="py-3 px-4 tabular-nums font-medium text-text-primary">
                            {contact.score}
                          </td>
                          <td className="py-3 px-4 text-text-secondary">
                            {contact.source || '—'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1">
                              {tgList.length === 0 ? (
                                <span className="text-text-muted">—</span>
                              ) : (
                                tgList.map((tg) => (
                                  <span
                                    key={tg.id}
                                    className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-medium text-white"
                                    style={{ backgroundColor: tg.color }}
                                  >
                                    {tg.name}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right text-text-secondary tabular-nums">
                            {formatDateShort(contact.last_activity_at ?? contact.updated_at, locale)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: PIPELINE KANBAN */}
      {tab === 'pipeline' && (
        <div className="flex flex-col gap-4">
          {!canKanban ? (
            <FeatureLockedCard
              title={ct.featureLockedTitle}
              message={ct.featureLockedStarter}
              actionLabel={ct.upgradeButton}
              onUpgrade={onGoToPlans}
            />
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[12.5px] font-semibold text-text-secondary">
                    {ct.pipeline.selectLabel}:
                  </label>
                  <select
                    value={activePipeline?.id ?? ''}
                    onChange={(e) => setSelectedPipelineId(e.target.value)}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                  >
                    {dataset.pipelines.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  {canMultiplePipelines && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setNewPipelineOpen((v) => !v)}
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {ct.pipeline.newPipelineButton}
                    </Button>
                  )}
                </div>

                {canOpportunitiesSales && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setCreateOppContactId(undefined);
                      setCreateOppOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {ct.actions.newOpportunity}
                  </Button>
                )}
              </div>

              {newPipelineOpen && canMultiplePipelines && (
                <form
                  onSubmit={(e) => void handleCreatePipeline(e)}
                  className="surface-card rounded-[var(--radius-card)] p-3 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={newPipelineName}
                    onChange={(e) => setNewPipelineName(e.target.value)}
                    placeholder={ct.pipeline.newPipelinePlaceholder}
                    className="h-9 flex-1 min-w-[200px] rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
                  />
                  <Button type="submit" size="sm" variant="primary">
                    {ct.pipeline.createPipelineAction}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setNewPipelineOpen(false)}
                  >
                    {t.common.cancel}
                  </Button>
                </form>
              )}

              <p className="text-[12px] text-text-muted">{ct.pipeline.wonHint}</p>

              <div className="overflow-x-auto pb-2">
                <div className="flex gap-3 min-w-max">
                  {activeStages.map((stage, stageIdx) => {
                    const stageOpps = dataset.opportunities.filter(
                      (o) =>
                        (activePipeline ? o.pipeline_id === activePipeline.id : true) &&
                        o.stage_id === stage.id,
                    );
                    const totals: Record<string, number> = {};
                    for (const opp of stageOpps) {
                      const curr = (opp.currency || 'USD').toUpperCase();
                      totals[curr] = (totals[curr] ?? 0) + opp.expected_amount_cents;
                    }
                    return (
                      <div
                        key={stage.id}
                        className="w-72 shrink-0 rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle p-3 flex flex-col gap-3"
                      >
                        <div className="flex flex-col gap-1 border-b border-border-subtle pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-text-primary truncate">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: stage.color }}
                              />
                              <span className="truncate">{stage.name}</span>
                            </span>
                            <span className="text-[11.5px] text-text-muted tabular-nums shrink-0">
                              {formatMessage(ct.pipeline.oppCount, { count: stageOpps.length })}
                            </span>
                          </div>
                          <span className="text-[12px] font-medium text-text-secondary tabular-nums">
                            {formatCurrencyTotals(totals, defaultCurrency, locale)}
                          </span>
                        </div>

                        <div className="flex flex-col gap-2">
                          {stageOpps.length === 0 ? (
                            <p className="text-[12px] text-text-muted text-center py-4">
                              {ct.pipeline.emptyColumn}
                            </p>
                          ) : (
                            stageOpps.map((opp) => {
                              const contact = contactsById.get(opp.contact_id) ?? null;
                              const isLocked = Boolean(contact?.is_locked_by_plan);
                              return (
                                <div
                                  key={opp.id}
                                  className="surface-card rounded-[var(--radius-card)] p-3 flex flex-col gap-2"
                                >
                                  <div className="flex flex-col gap-0.5">
                                    <span className="text-[13px] font-semibold text-text-primary leading-snug">
                                      {opp.name}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isLocked || !contact}
                                      onClick={() => contact && !isLocked && setSelectedContactId(contact.id)}
                                      className={cn(
                                        'text-left text-[12px] truncate',
                                        isLocked
                                          ? 'text-text-muted cursor-default'
                                          : 'text-text-secondary hover:underline cursor-pointer',
                                      )}
                                    >
                                      {getContactDisplayName(
                                        contact,
                                        formatMessage(ct.lockedBannerTitle, { count: 1 }),
                                      )}
                                    </button>
                                  </div>

                                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                                    <span className="font-semibold text-text-primary tabular-nums">
                                      {formatCents(opp.expected_amount_cents, opp.currency, locale)}
                                    </span>
                                    <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                                      {ct.oppStatuses[opp.status]}
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-border-subtle">
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={stageIdx === 0}
                                        onClick={() => void handleMoveStage(opp, -1)}
                                        title={ct.actions.movePrev}
                                        aria-label={ct.actions.movePrev}
                                        className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--radius-control)] border border-border-subtle hover:bg-state-hover disabled:opacity-35 cursor-pointer"
                                      >
                                        <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={stageIdx === activeStages.length - 1}
                                        onClick={() => void handleMoveStage(opp, 1)}
                                        title={ct.actions.moveNext}
                                        aria-label={ct.actions.moveNext}
                                        className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--radius-control)] border border-border-subtle hover:bg-state-hover disabled:opacity-35 cursor-pointer"
                                      >
                                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                                      </button>
                                    </div>

                                    {opp.status === 'open' && (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => void handleWinOpp(opp)}
                                          title={ct.actions.markWon}
                                          aria-label={ct.actions.markWon}
                                          className="h-7 px-2 inline-flex items-center gap-1 rounded-[var(--radius-control)] bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold hover:bg-emerald-600/20 cursor-pointer"
                                        >
                                          <Trophy className="h-3 w-3" strokeWidth={1.7} />
                                          <span>{ct.oppStatuses.won}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleLoseOpp(opp)}
                                          title={ct.actions.markLost}
                                          aria-label={ct.actions.markLost}
                                          className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--radius-control)] text-text-muted hover:text-danger hover:bg-state-hover cursor-pointer"
                                        >
                                          <XCircle className="h-3.5 w-3.5" strokeWidth={1.6} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: SALES & PAYMENTS */}
      {tab === 'sales' && (
        <div className="flex flex-col gap-4">
          {!canOpportunitiesSales ? (
            <FeatureLockedCard
              title={ct.featureLockedTitle}
              message={ct.featureLockedStarter}
              actionLabel={ct.upgradeButton}
              onUpgrade={onGoToPlans}
            />
          ) : (
            <>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setCreateSaleContactId(undefined);
                    setCreateSaleOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {ct.actions.newDirectSale}
                </Button>
              </div>

              {dataset.sales.length === 0 ? (
                <div className="surface-card rounded-[var(--radius-card)] p-10 text-center flex flex-col items-center gap-2">
                  <Wallet className="h-6 w-6 text-text-muted" strokeWidth={1.5} />
                  <h3 className="text-[14px] font-semibold text-text-primary">
                    {ct.sales.emptyTitle}
                  </h3>
                  <p className="text-[13px] text-text-secondary max-w-md">{ct.sales.emptyBody}</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {dataset.sales.map((sale) => {
                    const payments = dataset.salePayments.filter((p) => p.sale_id === sale.id);
                    const fin = computeSaleFinancials(sale, payments);
                    const contact = contactsById.get(sale.contact_id) ?? null;
                    const expanded = expandedSaleId === sale.id;

                    return (
                      <div
                        key={sale.id}
                        className="surface-card rounded-[var(--radius-card)] overflow-hidden"
                      >
                        <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] font-semibold text-text-primary">
                                {sale.product_name}
                              </span>
                              <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                                {sale.opportunity_id ? ct.sales.fromOppBadge : ct.sales.directBadge}
                              </span>
                              <span
                                className={cn(
                                  'rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold',
                                  fin.derivedStatus === 'paid'
                                    ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                                    : fin.derivedStatus === 'canceled'
                                      ? 'bg-surface-inset text-text-muted'
                                      : 'bg-surface-inset text-text-primary',
                                )}
                              >
                                {ct.saleStatuses[fin.derivedStatus]}
                              </span>
                              {fin.hasOverdue && (
                                <span className="rounded-[var(--radius-pill)] bg-red-600/10 text-danger px-2 py-0.5 text-[11px] font-semibold">
                                  {ct.saleStatuses.overdueBadge}
                                </span>
                              )}
                            </div>
                            <span className="text-[12.5px] text-text-secondary">
                              {getContactDisplayName(
                                contact,
                                formatMessage(ct.lockedBannerTitle, { count: 1 }),
                              )}{' '}
                              · {formatDateShort(sale.sold_at, locale)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-4">
                            <div className="flex flex-wrap items-center gap-4 text-[12.5px] tabular-nums">
                              <div className="flex flex-col">
                                <span className="text-text-muted text-[11px]">{ct.kpis.sold}</span>
                                <span className="font-semibold text-text-primary">
                                  {formatCents(sale.total_amount_cents, sale.currency, locale)}
                                </span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-text-muted text-[11px]">
                                  {ct.kpis.collected}
                                </span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  {formatCents(fin.paidCents, sale.currency, locale)}
                                </span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-text-muted text-[11px]">
                                  {ct.kpis.pending}
                                </span>
                                <span className="font-semibold text-text-primary">
                                  {formatCents(fin.pendingCents, sale.currency, locale)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {sale.status !== 'canceled' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setSaleToCancel(sale)}
                                >
                                  {ct.actions.cancelSale}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setExpandedSaleId(expanded ? null : sale.id)}
                              >
                                <ChevronDown
                                  className={cn(
                                    'h-3.5 w-3.5 transition-transform',
                                    expanded && 'rotate-180',
                                  )}
                                  strokeWidth={1.6}
                                />
                                {ct.sales.installmentsTitle} ({payments.length})
                              </Button>
                            </div>
                          </div>
                        </div>

                        {expanded && (
                          <div className="border-t border-border-subtle bg-surface-panel p-4 flex flex-col gap-3">
                            {!canPayments ? (
                              <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                                <span className="inline-flex items-center gap-1.5 text-text-secondary">
                                  <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                                  {ct.featureLockedPro}
                                </span>
                                <Button size="sm" variant="secondary" onClick={onGoToPlans}>
                                  {ct.upgradeButton}
                                </Button>
                              </div>
                            ) : (
                              <>
                                {payments.length === 0 ? (
                                  <p className="text-[12.5px] text-text-muted">
                                    {ct.sales.noPayments}
                                  </p>
                                ) : (
                                  <div className="flex flex-col gap-2">
                                    {payments.map((pay) => {
                                      const overdue = isPaymentOverdue(pay);
                                      return (
                                        <div
                                          key={pay.id}
                                          className="rounded-[var(--radius-card)] bg-surface-card border border-border-subtle px-3 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12.5px]"
                                        >
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-semibold text-text-primary tabular-nums">
                                              {formatMessage(ct.sales.installmentLabel, {
                                                n: pay.installment_number,
                                              })}
                                            </span>
                                            <span className="font-semibold text-text-primary tabular-nums">
                                              {formatCents(pay.amount_cents, pay.currency, locale)}
                                            </span>
                                            <span className="text-text-secondary">
                                              {ct.paymentMethods[
                                                pay.method as keyof typeof ct.paymentMethods
                                              ] ?? pay.method}
                                            </span>
                                            <span
                                              className={cn(
                                                'text-[12px] tabular-nums',
                                                overdue
                                                  ? 'text-danger font-semibold'
                                                  : 'text-text-muted',
                                              )}
                                            >
                                              {pay.paid_at
                                                ? formatMessage(ct.sales.paidOn, {
                                                    date: formatDateShort(pay.paid_at, locale),
                                                  })
                                                : pay.due_date
                                                  ? formatMessage(ct.sales.dueOn, {
                                                      date: formatDateShort(pay.due_date, locale),
                                                    })
                                                  : ''}
                                            </span>
                                            <span
                                              className={cn(
                                                'rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold',
                                                overdue
                                                  ? 'bg-red-600/10 text-danger'
                                                  : pay.status === 'paid'
                                                    ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-400'
                                                    : 'bg-surface-inset text-text-secondary',
                                              )}
                                            >
                                              {overdue
                                                ? ct.paymentStatuses.overdue
                                                : ct.paymentStatuses[pay.status]}
                                            </span>
                                          </div>

                                          {sale.status !== 'canceled' && pay.status === 'scheduled' && (
                                            <div className="flex items-center gap-2">
                                              <Button
                                                size="sm"
                                                variant="primary"
                                                onClick={() =>
                                                  void markPaymentPaid(sale, pay).then(async () => {
                                                    await refresh();
                                                    showToast(ct.toasts.paymentPaid);
                                                  })
                                                }
                                              >
                                                {ct.actions.markPaid}
                                              </Button>
                                              <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() =>
                                                  void voidSalePayment(sale, pay).then(async () => {
                                                    await refresh();
                                                    showToast(ct.toasts.paymentVoided);
                                                  })
                                                }
                                              >
                                                {ct.actions.voidPayment}
                                              </Button>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {sale.status !== 'canceled' && (
                                  <div>
                                    {addingPaymentForSaleId === sale.id ? (
                                      <form
                                        onSubmit={(e) => void handleAddPayment(e, sale)}
                                        className="rounded-[var(--radius-card)] bg-surface-card border border-border-subtle p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 items-end"
                                      >
                                        <div className="flex flex-col gap-1">
                                          <label className="text-[11.5px] font-semibold text-text-secondary">
                                            {ct.sales.amountLabel}
                                          </label>
                                          <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            value={payAmount}
                                            onChange={(e) => setPayAmount(e.target.value)}
                                            className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[12.5px] tabular-nums"
                                          />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                          <label className="text-[11.5px] font-semibold text-text-secondary">
                                            {ct.sales.methodLabel}
                                          </label>
                                          <select
                                            value={payMethod}
                                            onChange={(e) => setPayMethod(e.target.value)}
                                            className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2 text-[12.5px]"
                                          >
                                            {PAYMENT_METHODS.map((pm) => (
                                              <option key={pm} value={pm}>
                                                {ct.paymentMethods[pm]}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                        <div className="flex flex-col gap-1">
                                          <label className="text-[11.5px] font-semibold text-text-secondary">
                                            {ct.sales.dueDateLabel}
                                          </label>
                                          <input
                                            type="date"
                                            value={payDueDate}
                                            onChange={(e) => setPayDueDate(e.target.value)}
                                            className="h-8 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2 text-[12.5px] tabular-nums"
                                          />
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <Button type="submit" size="sm" variant="primary">
                                            {ct.modals.submit}
                                          </Button>
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => setAddingPaymentForSaleId(null)}
                                          >
                                            {t.common.cancel}
                                          </Button>
                                        </div>
                                      </form>
                                    ) : (
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => {
                                          setPayAmount('');
                                          setPayNotes('');
                                          setAddingPaymentForSaleId(sale.id);
                                        }}
                                      >
                                        <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                                        {ct.actions.addInstallment}
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: ACTIVITIES */}
      {tab === 'activities' && (
        <div className="flex flex-col gap-4">
          {!canNotesActivitiesTags ? (
            <FeatureLockedCard
              title={ct.featureLockedTitle}
              message={ct.featureLockedStarter}
              actionLabel={ct.upgradeButton}
              onUpgrade={onGoToPlans}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 bg-surface-inset p-1 rounded-[var(--radius-control)]">
                  {(
                    [
                      ['all', ct.activities.filterAll],
                      ['pending', ct.activities.filterPending],
                      ['overdue', ct.activities.filterOverdue],
                      ['completed', ct.activities.filterCompleted],
                    ] as Array<[ActivityFilter, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActivityFilter(id)}
                      className={cn(
                        'h-7 px-3 rounded-[var(--radius-control)] text-[12px] font-medium cursor-pointer',
                        activityFilter === id
                          ? 'bg-surface-card text-text-primary font-semibold shadow-xs'
                          : 'text-text-secondary',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setCreateActivityContactId(undefined);
                    setCreateActivityOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {ct.actions.newActivity}
                </Button>
              </div>

              {filteredActivities.length === 0 ? (
                <div className="surface-card rounded-[var(--radius-card)] p-10 text-center flex flex-col items-center gap-2">
                  <ActivityIcon className="h-6 w-6 text-text-muted" strokeWidth={1.5} />
                  <h3 className="text-[14px] font-semibold text-text-primary">
                    {ct.activities.emptyTitle}
                  </h3>
                  <p className="text-[13px] text-text-secondary max-w-md">
                    {ct.activities.emptyBody}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredActivities.map((act) => {
                    const contact = contactsById.get(act.contact_id) ?? null;
                    const overdue = isActivityOverdue(act);
                    const isLocked = Boolean(contact?.is_locked_by_plan);
                    return (
                      <div
                        key={act.id}
                        className="surface-card rounded-[var(--radius-card)] p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              void toggleActivityCompleted(act).then(async () => {
                                await refresh();
                                showToast(ct.toasts.activityUpdated);
                              })
                            }
                            aria-label={
                              act.completed_at ? ct.actions.reopen : ct.actions.complete
                            }
                            className="mt-0.5 cursor-pointer text-text-primary"
                          >
                            {act.completed_at ? (
                              <CheckCircle2
                                className="h-4.5 w-4.5 text-emerald-600"
                                strokeWidth={1.7}
                              />
                            ) : (
                              <Circle className="h-4.5 w-4.5 text-text-muted" strokeWidth={1.5} />
                            )}
                          </button>

                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'text-[13.5px] font-semibold',
                                  act.completed_at
                                    ? 'line-through text-text-muted'
                                    : 'text-text-primary',
                                )}
                              >
                                {act.title}
                              </span>
                              <span className="rounded-[var(--radius-pill)] bg-surface-inset px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                                {ct.activityTypes[act.activity_type]}
                              </span>
                              {overdue && (
                                <span className="rounded-[var(--radius-pill)] bg-red-600/10 text-danger px-2 py-0.5 text-[11px] font-semibold">
                                  {ct.activities.overdueBadge}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[12px] text-text-secondary">
                              <button
                                type="button"
                                disabled={isLocked || !contact}
                                onClick={() =>
                                  contact && !isLocked && setSelectedContactId(contact.id)
                                }
                                className={cn(
                                  isLocked
                                    ? 'text-text-muted cursor-default'
                                    : 'hover:underline cursor-pointer',
                                )}
                              >
                                {getContactDisplayName(
                                  contact,
                                  formatMessage(ct.lockedBannerTitle, { count: 1 }),
                                )}
                              </button>
                              {act.due_at && (
                                <span className={cn(overdue && 'text-danger font-semibold')}>
                                  {formatMessage(ct.activities.dueLabel, {
                                    date: formatDateShort(act.due_at, locale),
                                  })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void deleteActivity(orgId, act.id).then(() => refresh())
                          }
                          aria-label={t.common.cancel}
                          className="text-text-muted hover:text-danger cursor-pointer p-1"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: CONFIG (Tags, Custom Fields, Saved Views) */}
      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Tags */}
          <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[15px] font-semibold text-text-primary">{ct.config.tagsTitle}</h2>
              <p className="text-[12.5px] text-text-secondary">{ct.config.tagsSubtitle}</p>
            </div>
            {!canNotesActivitiesTags ? (
              <div className="flex items-center justify-between gap-3 text-[12.5px] text-text-secondary bg-surface-panel rounded-[var(--radius-card)] p-3">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                  {ct.featureLockedStarter}
                </span>
                <Button size="sm" variant="secondary" onClick={onGoToPlans}>
                  {ct.upgradeButton}
                </Button>
              </div>
            ) : (
              <>
                <form onSubmit={(e) => void handleCreateTag(e)} className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tagName}
                      onChange={(e) => setTagName(e.target.value)}
                      placeholder={ct.config.tagNamePlaceholder}
                      className="h-9 flex-1 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                    />
                    <Button type="submit" size="sm" variant="primary" disabled={!tagName.trim()}>
                      {ct.config.addTag}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TAG_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setTagColor(color)}
                        aria-label={color}
                        className={cn(
                          'h-6 w-6 rounded-full cursor-pointer transition-transform',
                          tagColor === color && 'ring-2 ring-offset-2 ring-text-primary scale-105',
                        )}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </form>

                {dataset.tags.length === 0 ? (
                  <p className="text-[12.5px] text-text-muted">{ct.config.noTags}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {dataset.tags.map((tg) => (
                      <span
                        key={tg.id}
                        className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] px-2.5 py-1 text-[12px] font-medium text-white"
                        style={{ backgroundColor: tg.color }}
                      >
                        {tg.name}
                        <button
                          type="button"
                          onClick={() => void deleteTag(orgId, tg.id).then(() => refresh())}
                          aria-label={t.common.cancel}
                          className="opacity-80 hover:opacity-100 cursor-pointer"
                        >
                          <X className="h-3 w-3" strokeWidth={2} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Saved Views */}
          <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {ct.config.savedViewsTitle}
              </h2>
              <p className="text-[12.5px] text-text-secondary">{ct.config.savedViewsSubtitle}</p>
            </div>
            {!canSavedViews ? (
              <div className="flex items-center justify-between gap-3 text-[12.5px] text-text-secondary bg-surface-panel rounded-[var(--radius-card)] p-3">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                  {ct.featureLockedPro}
                </span>
                <Button size="sm" variant="secondary" onClick={onGoToPlans}>
                  {ct.upgradeButton}
                </Button>
              </div>
            ) : dataset.savedViews.length === 0 ? (
              <p className="text-[12.5px] text-text-muted">{ct.config.noSavedViews}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {dataset.savedViews.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <span className="font-medium text-text-primary truncate">{v.name}</span>
                    <button
                      type="button"
                      onClick={() => void deleteSavedView(orgId, v.id).then(() => refresh())}
                      aria-label={t.common.cancel}
                      className="text-text-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Custom Fields */}
          <div className="surface-card rounded-[var(--radius-card)] p-5 flex flex-col gap-4 lg:col-span-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-[15px] font-semibold text-text-primary">
                {ct.config.customFieldsTitle}
              </h2>
              <p className="text-[12.5px] text-text-secondary">{ct.config.customFieldsSubtitle}</p>
            </div>
            {!canCustomFields ? (
              <div className="flex items-center justify-between gap-3 text-[12.5px] text-text-secondary bg-surface-panel rounded-[var(--radius-card)] p-3">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" strokeWidth={1.6} />
                  {ct.featureLockedPro}
                </span>
                <Button size="sm" variant="secondary" onClick={onGoToPlans}>
                  {ct.upgradeButton}
                </Button>
              </div>
            ) : (
              <>
                <form
                  onSubmit={(e) => void handleCreateCustomField(e)}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={fieldLabel}
                    onChange={(e) => setFieldLabel(e.target.value)}
                    placeholder={ct.config.fieldLabelPlaceholder}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                  />
                  <select
                    value={fieldEntity}
                    onChange={(e) =>
                      setFieldEntity(e.target.value as 'contact' | 'opportunity')
                    }
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px]"
                  >
                    <option value="contact">{ct.config.fieldEntityContact}</option>
                    <option value="opportunity">{ct.config.fieldEntityOpp}</option>
                  </select>
                  <select
                    value={fieldType}
                    onChange={(e) =>
                      setFieldType(e.target.value as CustomFieldDefinition['field_type'])
                    }
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-2.5 text-[13px]"
                  >
                    {(['text', 'number', 'date', 'select', 'boolean'] as const).map((ft) => (
                      <option key={ft} value={ft}>
                        {ct.config.fieldTypes[ft]}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" size="sm" variant="primary" disabled={!fieldLabel.trim()}>
                    {ct.config.addField}
                  </Button>
                  {fieldType === 'select' && (
                    <input
                      type="text"
                      value={fieldOptions}
                      onChange={(e) => setFieldOptions(e.target.value)}
                      placeholder={ct.config.fieldOptionsPlaceholder}
                      className="h-9 sm:col-span-4 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                    />
                  )}
                </form>

                {dataset.customFieldDefinitions.length === 0 ? (
                  <p className="text-[12.5px] text-text-muted">{ct.config.noFields}</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {dataset.customFieldDefinitions.map((cf) => (
                      <div
                        key={cf.id}
                        className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-text-primary">{cf.label}</span>
                          <span className="rounded-[var(--radius-pill)] bg-surface-card border border-border-subtle px-2 py-0.5 text-[11px] text-text-secondary">
                            {cf.entity_type === 'contact'
                              ? ct.config.fieldEntityContact
                              : ct.config.fieldEntityOpp}
                          </span>
                          <span className="text-[12px] text-text-muted">
                            {ct.config.fieldTypes[cf.field_type]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void deleteCustomFieldDefinition(orgId, cf.id).then(() => refresh())
                          }
                          aria-label={t.common.cancel}
                          className="text-text-muted hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Footer note */}
      <p className="text-[12px] text-text-muted">{ct.nextBlockNote}</p>

      {/* Contact 360 Drawer */}
      {selectedContact && (
        <ContactDetailDrawer
          key={selectedContact.id}
          contact={selectedContact}
          dataset={dataset}
          entitlements={activeEntitlements}
          onClose={() => setSelectedContactId(null)}
          onRefresh={refresh}
          onToast={showToast}
          onGoToPlans={onGoToPlans}
          onOpenNewOpp={(contactId) => {
            setCreateOppContactId(contactId);
            setCreateOppOpen(true);
          }}
          onOpenNewSale={(contactId) => {
            setCreateSaleContactId(contactId);
            setCreateSaleOpen(true);
          }}
          onOpenNewActivity={(contactId) => {
            setCreateActivityContactId(contactId);
            setCreateActivityOpen(true);
          }}
        />
      )}

      {/* Modals */}
      {createContactOpen && (
        <CreateContactModal
          organizationId={orgId}
          entitlements={activeEntitlements}
          onClose={() => setCreateContactOpen(false)}
          onCreated={async () => {
            await refresh();
            showToast(ct.toasts.contactCreated);
          }}
        />
      )}

      {createOppOpen && (
        <CreateOpportunityModal
          organizationId={orgId}
          contacts={dataset.contacts}
          stages={dataset.pipelineStages}
          defaultContactId={createOppContactId}
          defaultPipelineId={activePipeline?.id ?? null}
          defaultCurrency={defaultCurrency}
          onClose={() => setCreateOppOpen(false)}
          onCreated={async () => {
            await refresh();
            showToast(ct.toasts.oppCreated);
          }}
        />
      )}

      {createSaleOpen && (
        <CreateDirectSaleModal
          organizationId={orgId}
          contacts={dataset.contacts}
          defaultContactId={createSaleContactId}
          defaultCurrency={defaultCurrency}
          onClose={() => setCreateSaleOpen(false)}
          onCreated={async () => {
            await refresh();
            showToast(ct.toasts.saleCreated);
          }}
        />
      )}

      {createActivityOpen && (
        <CreateActivityModal
          organizationId={orgId}
          contacts={dataset.contacts}
          defaultContactId={createActivityContactId}
          onClose={() => setCreateActivityOpen(false)}
          onCreated={async () => {
            await refresh();
            showToast(ct.toasts.activityCreated);
          }}
        />
      )}

      {saveViewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-[var(--radius-panel)] surface-elevated-panel p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-text-primary">
                {ct.modals.saveViewTitle}
              </h2>
              <button
                type="button"
                onClick={() => setSaveViewOpen(false)}
                aria-label={t.common.close}
                className="p-1 rounded-[var(--radius-control)] hover:bg-state-hover text-text-secondary cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveView(e)} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-text-secondary">
                  {ct.modals.viewNameLabel}
                </label>
                <input
                  type="text"
                  value={saveViewName}
                  onChange={(e) => setSaveViewName(e.target.value)}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setSaveViewOpen(false)}
                >
                  {t.common.cancel}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={!saveViewName.trim()}
                >
                  {ct.modals.submit}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(saleToCancel)}
        title={ct.sales.cancelConfirmTitle}
        description={formatMessage(ct.sales.cancelConfirmBody, {
          name: saleToCancel?.product_name ?? '',
        })}
        confirmLabel={ct.actions.cancelSale}
        cancelLabel={t.common.cancel}
        destructive
        onCancel={() => setSaleToCancel(null)}
        onConfirm={() => {
          if (!saleToCancel) return;
          void cancelSale(saleToCancel).then(async () => {
            setSaleToCancel(null);
            await refresh();
            showToast(ct.toasts.saleCanceled);
          });
        }}
      />

      {/* Toast */}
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
