'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Funnel } from '@/types/database';
import { slugifyResourceName } from '@/domain/builder/library';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';

export interface FunnelFormValues {
  name: string;
  slug: string;
  description: string;
  status: Funnel['status'];
  includeInitialPage: boolean;
  initialPageName: string;
}

export interface FunnelFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  funnel?: Funnel | null;
  saving: boolean;
  errorMsg?: string | null;
  showPlanLink?: boolean;
  onGoToPlans?: () => void;
  onSubmit: (values: FunnelFormValues) => Promise<void> | void;
  onCancel: () => void;
}

function FunnelFormModalBody({
  mode,
  funnel,
  saving,
  errorMsg,
  showPlanLink,
  onGoToPlans,
  onSubmit,
  onCancel,
}: Omit<FunnelFormModalProps, 'open'>) {
  const { t } = useApp();
  const [name, setName] = useState(mode === 'edit' ? funnel?.name ?? '' : '');
  const [slug, setSlug] = useState(mode === 'edit' ? funnel?.slug ?? '' : '');
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
  const [description, setDescription] = useState(
    mode === 'edit' ? funnel?.description ?? '' : '',
  );
  const [status, setStatus] = useState<Funnel['status']>(
    mode === 'edit' ? funnel?.status ?? 'draft' : 'draft',
  );
  const [includeInitialPage, setIncludeInitialPage] = useState(true);
  const [initialPageName, setInitialPageName] = useState(
    t.funnels.funnelModal.initialPageDefault,
  );
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, saving]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugifyResourceName(value));
    }
    setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setLocalError(t.funnels.funnelModal.nameRequired);
      return;
    }
    setLocalError(null);
    await onSubmit({
      name: trimmed,
      slug: slug.trim() || slugifyResourceName(trimmed),
      description: description.trim(),
      status,
      includeInitialPage,
      initialPageName: initialPageName.trim() || t.funnels.funnelModal.initialPageDefault,
    });
  };

  const displayError = localError || errorMsg;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="funnel-form-modal-title"
      onClick={() => {
        if (!saving) onCancel();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="funnel-form-modal-title"
            className="text-[18px] font-semibold text-text-primary leading-snug"
          >
            {mode === 'create'
              ? t.funnels.funnelModal.createTitle
              : t.funnels.funnelModal.editTitle}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label={t.common.close}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="funnel-name-input"
            className="text-[12px] font-medium text-text-secondary"
          >
            {t.funnels.funnelModal.nameLabel}
          </label>
          <input
            id="funnel-name-input"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder={t.funnels.funnelModal.namePlaceholder}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="funnel-slug-input"
            className="text-[12px] font-medium text-text-secondary"
          >
            {t.funnels.funnelModal.slugLabel}
          </label>
          <input
            id="funnel-slug-input"
            type="text"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder={t.funnels.funnelModal.slugPlaceholder}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] font-mono text-text-primary focus:outline-none focus:border-border-strong"
          />
          <span className="text-[11px] text-text-muted">
            {t.funnels.funnelModal.slugHint}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="funnel-description-input"
            className="text-[12px] font-medium text-text-secondary"
          >
            {t.funnels.funnelModal.descriptionLabel}
          </label>
          <textarea
            id="funnel-description-input"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.funnels.funnelModal.descriptionPlaceholder}
            className="rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 py-2 text-[13px] text-text-primary resize-none focus:outline-none focus:border-border-strong"
          />
        </div>

        {mode === 'edit' ? (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="funnel-status-select"
              className="text-[12px] font-medium text-text-secondary"
            >
              {t.funnels.funnelModal.statusLabel}
            </label>
            <select
              id="funnel-status-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as Funnel['status'])}
              className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
            >
              <option value="draft">{t.funnels.statuses.draft}</option>
              <option value="published">{t.funnels.statuses.published}</option>
              <option value="archived">{t.funnels.statuses.archived}</option>
            </select>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 rounded-[var(--radius-control)] bg-surface-panel p-3">
            <label className="flex items-center gap-2.5 text-[13px] text-text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInitialPage}
                onChange={(e) => setIncludeInitialPage(e.target.checked)}
                className="h-4 w-4 rounded accent-[#181818]"
              />
              <span>{t.funnels.funnelModal.includeInitialPage}</span>
            </label>
            {includeInitialPage && (
              <div className="flex flex-col gap-1 pl-6">
                <label
                  htmlFor="initial-page-name"
                  className="text-[11px] font-medium text-text-secondary"
                >
                  {t.funnels.funnelModal.initialPageNameLabel}
                </label>
                <input
                  id="initial-page-name"
                  type="text"
                  value={initialPageName}
                  onChange={(e) => setInitialPageName(e.target.value)}
                  className="h-8 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-2.5 text-[12px] text-text-primary focus:outline-none focus:border-border-strong"
                />
              </div>
            )}
          </div>
        )}

        {displayError && (
          <div className="rounded-[var(--radius-control)] bg-[var(--danger-bg)] px-3 py-2 text-[12px] text-danger flex items-center justify-between gap-2">
            <span>{displayError}</span>
            {showPlanLink && onGoToPlans && (
              <button
                type="button"
                onClick={() => {
                  onCancel();
                  onGoToPlans();
                }}
                className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
              >
                {t.funnels.toasts.viewPlans}
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" size="sm" loading={saving} disabled={saving}>
            {mode === 'create'
              ? t.funnels.funnelModal.saveCreate
              : t.funnels.funnelModal.saveEdit}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function FunnelFormModal({ open, ...rest }: FunnelFormModalProps) {
  if (!open) return null;
  const key = `${rest.mode}:${rest.funnel?.id ?? 'new'}:${rest.funnel?.updated_at ?? ''}`;
  return <FunnelFormModalBody key={key} {...rest} />;
}
