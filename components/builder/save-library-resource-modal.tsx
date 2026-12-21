'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { LibraryCategory } from '@/types/database';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';

export interface SaveLibraryResourceModalProps {
  open: boolean;
  mode: 'template' | 'block' | 'edit';
  initialName?: string;
  initialDescription?: string;
  initialCategoryId?: string | null;
  categories: LibraryCategory[];
  saving?: boolean;
  onSave: (values: {
    name: string;
    description: string;
    categoryId: string | null;
  }) => Promise<void> | void;
  onCancel: () => void;
}

function SaveLibraryResourceForm({
  mode,
  initialName = '',
  initialDescription = '',
  initialCategoryId = null,
  categories,
  saving = false,
  onSave,
  onCancel,
}: Omit<SaveLibraryResourceModalProps, 'open'>) {
  const { t } = useApp();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [categoryId, setCategoryId] = useState<string>(initialCategoryId ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const title =
    mode === 'template'
      ? t.builder.b3.saveModal.templateTitle
      : mode === 'block'
        ? t.builder.b3.saveModal.blockTitle
        : t.builder.b3.saveModal.editTitle;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.builder.b3.saveModal.nameLabel);
      return;
    }
    setError(null);
    await onSave({
      name: trimmed,
      description: description.trim(),
      categoryId: categoryId || null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[18px] font-semibold text-text-primary leading-snug">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.common.close}
            className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-medium text-text-secondary">
            {t.builder.b3.saveModal.nameLabel}
          </label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.builder.b3.saveModal.namePlaceholder}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
          />
          {error && <span className="text-[11px] text-danger">{error}</span>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-medium text-text-secondary">
            {t.builder.b3.saveModal.descriptionLabel}
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.builder.b3.saveModal.descriptionPlaceholder}
            className="rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 py-2 text-[13px] text-text-primary resize-none focus:outline-none focus:border-border-strong"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-medium text-text-secondary">
            {t.builder.b3.saveModal.categoryLabel}
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-9 rounded-[var(--radius-control)] border border-border-default bg-surface-card px-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
          >
            <option value="">{t.builder.b3.emptyCategory}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {mode !== 'edit' && (
          <p className="text-[11px] text-text-muted leading-relaxed rounded-[6px] bg-surface-panel px-3 py-2">
            {t.builder.b3.saveModal.noOperationalDataNote}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" size="sm" loading={saving} disabled={saving}>
            {t.builder.b3.saveModal.saveAction}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function SaveLibraryResourceModal({ open, ...rest }: SaveLibraryResourceModalProps) {
  if (!open) return null;
  const key = `${rest.mode}:${rest.initialName ?? ''}:${rest.initialCategoryId ?? ''}`;
  return <SaveLibraryResourceForm key={key} {...rest} />;
}
