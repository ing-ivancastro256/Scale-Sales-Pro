'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { FunnelPage, FunnelPageType } from '@/types/database';
import { FUNNEL_PAGE_TYPES } from '@/domain/funnels';
import { slugifyResourceName } from '@/domain/builder/library';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { formatMessage } from '@/i18n';

export interface PageFormValues {
  name: string;
  pageType: FunnelPageType;
  slug: string;
}

export interface PageFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  funnelSlug: string;
  page?: FunnelPage | null;
  saving: boolean;
  errorMsg?: string | null;
  showPlanLink?: boolean;
  onGoToPlans?: () => void;
  onSubmit: (values: PageFormValues) => Promise<void> | void;
  onCancel: () => void;
}

function PageFormModalBody({
  mode,
  funnelSlug,
  page,
  saving,
  errorMsg,
  showPlanLink,
  onGoToPlans,
  onSubmit,
  onCancel,
}: Omit<PageFormModalProps, 'open'>) {
  const { t } = useApp();
  const [name, setName] = useState(mode === 'edit' ? page?.name ?? '' : '');
  const [pageType, setPageType] = useState<FunnelPageType>(
    mode === 'edit' ? page?.page_type ?? 'custom' : 'landing',
  );
  const [slug, setSlug] = useState(mode === 'edit' ? page?.slug ?? '' : '');
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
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
      setLocalError(t.funnels.pageModal.nameRequired);
      return;
    }
    setLocalError(null);
    await onSubmit({
      name: trimmed,
      pageType,
      slug: slug.trim() || slugifyResourceName(trimmed),
    });
  };

  const previewSlug = slug.trim() || slugifyResourceName(name.trim() || pageType);
  const displayError = localError || errorMsg;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="page-form-modal-title"
      onClick={() => {
        if (!saving) onCancel();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="page-form-modal-title"
            className="text-[18px] font-semibold text-text-primary leading-snug"
          >
            {mode === 'create'
              ? t.funnels.pageModal.createTitle
              : t.funnels.pageModal.editTitle}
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
            htmlFor="page-name-input"
            className="text-[12px] font-medium text-text-secondary"
          >
            {t.funnels.pageModal.nameLabel}
          </label>
          <input
            id="page-name-input"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder={t.funnels.pageModal.namePlaceholder}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="page-type-select"
            className="text-[12px] font-medium text-text-secondary"
          >
            {t.funnels.pageModal.typeLabel}
          </label>
          <select
            id="page-type-select"
            value={pageType}
            onChange={(e) => setPageType(e.target.value as FunnelPageType)}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
          >
            {FUNNEL_PAGE_TYPES.map((typeKey) => (
              <option key={typeKey} value={typeKey}>
                {t.funnels.pageTypes[typeKey]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="page-slug-input"
            className="text-[12px] font-medium text-text-secondary"
          >
            {t.funnels.pageModal.slugLabel}
          </label>
          <input
            id="page-slug-input"
            type="text"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder={t.funnels.pageModal.slugPlaceholder}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] font-mono text-text-primary focus:outline-none focus:border-border-strong"
          />
          <span className="text-[11px] text-text-muted break-all">
            {formatMessage(t.funnels.pageModal.slugHint, {
              funnelSlug,
              slug: previewSlug,
            })}
          </span>
        </div>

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
              ? t.funnels.pageModal.saveCreate
              : t.funnels.pageModal.saveEdit}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function PageFormModal({ open, ...rest }: PageFormModalProps) {
  if (!open) return null;
  const key = `${rest.mode}:${rest.page?.id ?? 'new'}:${rest.page?.updated_at ?? ''}`;
  return <PageFormModalBody key={key} {...rest} />;
}
