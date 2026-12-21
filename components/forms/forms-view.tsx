'use client';

import React, { useMemo, useState } from 'react';
import {
  Copy,
  FileText,
  FlaskConical,
  Inbox,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Contact, Form, FormSubmission, FormType } from '@/types/database';
import {
  computeFormMetrics,
  getContactQuota,
  getFormQuota,
  normalizeScoringRules,
} from '@/domain/forms';
import {
  createFormRecord,
  deleteFormRecord,
  duplicateFormRecord,
} from '@/services/forms';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CreateFormModal } from './create-form-modal';
import { FormBuilderView, type FormBuilderTab } from './form-builder-view';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

interface FormsViewProps {
  forms: Form[];
  formSubmissions: FormSubmission[];
  contacts: Contact[];
  onDataChanged: () => Promise<void>;
  onGoToPlans: () => void;
}

export function FormsView({
  forms,
  formSubmissions,
  contacts,
  onDataChanged,
  onGoToPlans,
}: FormsViewProps) {
  const { session, t, activeEntitlements, pushToast } = useApp();

  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<FormBuilderTab>('fields');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);

  const formQuota = useMemo(
    () => getFormQuota(forms.length, activeEntitlements),
    [forms.length, activeEntitlements],
  );
  const contactQuota = useMemo(
    () => getContactQuota(contacts.length, activeEntitlements),
    [contacts.length, activeEntitlements],
  );

  const filteredForms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return forms
      .filter((f) => {
        if (statusFilter !== 'all' && f.status !== statusFilter) return false;
        if (q && !f.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, [forms, search, statusFilter]);

  const selectedForm = selectedFormId
    ? forms.find((f) => f.id === selectedFormId) ?? null
    : null;

  const handleCreate = async (input: {
    name: string;
    formType: FormType;
    locale: 'es' | 'en';
  }): Promise<string | null> => {
    const orgId = session?.organization.id;
    if (!orgId) return null;
    const res = await createFormRecord({
      organizationId: orgId,
      name: input.name,
      formType: input.formType,
      locale: input.locale,
      entitlements: activeEntitlements,
    });
    if (!res.ok) {
      if (res.error.code === 'form_limit_reached') {
        const { used, limit } = res.error;
        return formatMessage(t.forms.createModal.limitError, {
          used,
          limit: limit ?? t.forms.quotas.unlimited,
        });
      }
      return t.forms.createModal.advancedError;
    }
    await onDataChanged();
    pushToast(t.forms.toasts.created, 'success');
    setSelectedTab('fields');
    setSelectedFormId(res.form.id);
    return null;
  };

  const handleDuplicate = async (form: Form) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await duplicateFormRecord({
        form,
        entitlements: activeEntitlements,
        copySuffix: t.forms.copySuffix,
      });
      if (!res.ok) {
        if (res.error.code === 'form_limit_reached') {
          const { used, limit } = res.error;
          pushToast(
            formatMessage(t.forms.toasts.limitReached, {
              used,
              limit: limit ?? t.forms.quotas.unlimited,
            }),
            'warning',
          );
        }
        return;
      }
      await onDataChanged();
      pushToast(t.forms.toasts.duplicated, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !session?.organization.id || busy) return;
    setBusy(true);
    try {
      await deleteFormRecord(session.organization.id, deleteTarget.id);
      if (selectedFormId === deleteTarget.id) setSelectedFormId(null);
      setDeleteTarget(null);
      await onDataChanged();
      pushToast(t.forms.toasts.deleted, 'success');
    } finally {
      setBusy(false);
    }
  };

  if (selectedForm) {
    return (
      <FormBuilderView
        key={`${selectedForm.id}:${selectedTab}`}
        initialForm={selectedForm}
        initialTab={selectedTab}
        submissions={formSubmissions}
        contacts={contacts}
        entitlements={activeEntitlements}
        onBack={() => setSelectedFormId(null)}
        onDataChanged={onDataChanged}
        onGoToPlans={onGoToPlans}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary">
              {t.forms.badge}
            </span>
            <span className="text-[12px] text-text-secondary tabular-nums">
              {formatMessage(t.forms.quotas.forms, {
                used: formQuota.used,
                limit: formQuota.unlimited
                  ? t.forms.quotas.unlimited
                  : (formQuota.limit ?? 0),
              })}
            </span>
            <span className="text-text-muted">·</span>
            <span className="text-[12px] text-text-secondary tabular-nums">
              {formatMessage(t.forms.quotas.contacts, {
                used: contactQuota.used,
                limit: contactQuota.unlimited
                  ? t.forms.quotas.unlimited
                  : (contactQuota.limit ?? 0),
              })}
            </span>
          </div>
          <h1 className="text-[24px] font-semibold tracking-tight text-text-primary">
            {t.forms.title}
          </h1>
          <p className="text-[13.5px] text-text-secondary max-w-[68ch]">{t.forms.subtitle}</p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          {t.forms.createButton}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.65}
          />
          <input
            type="search"
            value={search}
            placeholder={t.forms.searchPlaceholder}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card pl-9 pr-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
          />
        </div>

        <div className="flex items-center gap-1 rounded-[var(--radius-control)] bg-surface-panel p-1 border border-border-subtle w-fit">
          {(['all', 'published', 'draft'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'h-7 px-3 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors',
                statusFilter === st
                  ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {t.forms.filters[st]}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {forms.length === 0 ? (
        <div className="rounded-[var(--radius-panel)] border border-dashed border-border-subtle bg-surface-panel p-12 text-center flex flex-col items-center gap-3">
          <FileText className="h-8 w-8 text-text-muted" strokeWidth={1.5} />
          <p className="text-[15px] font-semibold text-text-primary">{t.forms.list.emptyTitle}</p>
          <p className="text-[13px] text-text-secondary max-w-md">{t.forms.list.emptyBody}</p>
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            {t.forms.createButton}
          </Button>
        </div>
      ) : filteredForms.length === 0 ? (
        <div className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-panel p-8 text-center text-[13px] text-text-secondary">
          {t.forms.list.noMatches}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredForms.map((form) => {
            const metrics = computeFormMetrics(form.id, formSubmissions);
            const scoring = normalizeScoringRules(form.scoring_rules);
            const isPublished = form.status === 'published';

            return (
              <div
                key={form.id}
                className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card p-5 flex flex-col justify-between gap-4 hover:border-border-strong transition-colors"
              >
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset px-2 py-0.5 text-[11.5px] font-semibold text-text-secondary">
                      {t.forms.types[form.form_type]}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-[var(--radius-control)] px-2 py-0.5 text-[11.5px] font-semibold',
                        isPublished
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-surface-inset text-text-secondary',
                      )}
                    >
                      {isPublished ? t.forms.statuses.published : t.forms.statuses.draft}
                    </span>
                  </div>

                  <h2 className="text-[16px] font-semibold text-text-primary leading-snug truncate">
                    {form.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-text-secondary tabular-nums">
                    <span>{formatMessage(t.forms.list.responsesMetric, { count: metrics.total })}</span>
                    <span>·</span>
                    <span>{formatMessage(t.forms.list.qualifiedMetric, { count: metrics.qualified })}</span>
                    <span>·</span>
                    <span>
                      {scoring.enabled
                        ? formatMessage(t.forms.list.thresholdLabel, {
                            value: form.qualification_threshold,
                          })
                        : t.forms.list.scoringOff}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-3 border-t border-border-subtle">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        setSelectedTab('fields');
                        setSelectedFormId(form.id);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {t.forms.list.edit}
                    </Button>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        setSelectedTab('submissions');
                        setSelectedFormId(form.id);
                      }}
                    >
                      <Inbox className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {t.forms.list.submissions}
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setSelectedTab('preview');
                        setSelectedFormId(form.id);
                      }}
                    >
                      <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {t.forms.list.preview}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between text-[11.5px] text-text-muted">
                    <span>
                      {formatMessage(t.forms.list.updatedLabel, {
                        date: new Date(form.updated_at).toLocaleDateString(),
                      })}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDuplicate(form)}
                        aria-label={t.forms.list.duplicate}
                        title={t.forms.list.duplicate}
                        className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(form)}
                        aria-label={t.forms.list.delete}
                        title={t.forms.list.delete}
                        className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-danger hover:bg-danger/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[12px] text-text-muted px-1">{t.forms.nextBlockNote}</p>

      <CreateFormModal
        open={createOpen}
        entitlements={activeEntitlements}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
        onGoToPlans={onGoToPlans}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.forms.deleteConfirm.title}
        description={formatMessage(t.forms.deleteConfirm.body, {
          name: deleteTarget?.name ?? '',
        })}
        confirmLabel={t.forms.deleteConfirm.confirm}
        cancelLabel={t.common.cancel}
        destructive
        loading={busy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
