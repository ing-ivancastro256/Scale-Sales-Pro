'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { AppointmentType, Form } from '@/types/database';
import { LOCATION_TYPES, MEETING_PROVIDERS } from '@/domain/calendar';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';

interface AppointmentTypeModalProps {
  open: boolean;
  initial: AppointmentType | null;
  forms: Form[];
  onClose: () => void;
  onSave: (draft: {
    id?: string;
    name: string;
    slug: string;
    duration_minutes: number;
    buffer_before_minutes: number;
    buffer_after_minutes: number;
    min_notice_minutes: number;
    max_days_ahead: number;
    location_type: AppointmentType['location_type'];
    meeting_provider: AppointmentType['meeting_provider'];
    pre_form_id: string | null;
    locale: 'es' | 'en';
    is_active: boolean;
  }) => Promise<void>;
}

export function AppointmentTypeModal({
  open,
  initial,
  forms,
  onClose,
  onSave,
}: AppointmentTypeModalProps) {
  const { t, locale: appLocale } = useApp();
  const tt = t.calendar.types;

  const [name, setName] = useState(initial?.name ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [duration, setDuration] = useState(initial?.duration_minutes ?? 30);
  const [bufferBefore, setBufferBefore] = useState(initial?.buffer_before_minutes ?? 10);
  const [bufferAfter, setBufferAfter] = useState(initial?.buffer_after_minutes ?? 10);
  const [minNotice, setMinNotice] = useState(initial?.min_notice_minutes ?? 120);
  const [maxDaysAhead, setMaxDaysAhead] = useState(initial?.max_days_ahead ?? 30);
  const [locationType, setLocationType] = useState<AppointmentType['location_type']>(
    initial?.location_type ?? 'video',
  );
  const [meetingProvider, setMeetingProvider] = useState<AppointmentType['meeting_provider']>(
    initial?.meeting_provider ?? 'none',
  );
  const [preFormId, setPreFormId] = useState<string>(initial?.pre_form_id ?? '');
  const [typeLocale, setTypeLocale] = useState<'es' | 'en'>(initial?.locale ?? appLocale);
  const [isActive, setIsActive] = useState<boolean>(initial?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(tt.nameRequired);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave({
        id: initial?.id,
        name: name.trim(),
        slug: slug.trim() || name.trim(),
        duration_minutes: Math.max(10, Number(duration) || 30),
        buffer_before_minutes: Math.max(0, Number(bufferBefore) || 0),
        buffer_after_minutes: Math.max(0, Number(bufferAfter) || 0),
        min_notice_minutes: Math.max(0, Number(minNotice) || 0),
        max_days_ahead: Math.max(1, Math.min(90, Number(maxDaysAhead) || 30)),
        location_type: locationType,
        meeting_provider: meetingProvider,
        pre_form_id: preFormId || null,
        locale: typeLocale,
        is_active: isActive,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[18px] font-semibold text-text-primary">
            {initial ? tt.modalEditTitle : tt.modalCreateTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-[var(--radius-control)] hover:bg-state-hover text-text-secondary cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label className="text-[12.5px] font-semibold text-text-primary">
                {tt.nameLabel}
              </label>
              <input
                type="text"
                value={name}
                placeholder={tt.namePlaceholder}
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13.5px] text-text-primary focus:outline-none focus:border-border-strong"
                autoFocus
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label className="text-[12.5px] font-semibold text-text-primary">
                {tt.slugLabel}
              </label>
              <input
                type="text"
                value={slug}
                placeholder="diagnostico-30m"
                onChange={(e) => setSlug(e.target.value)}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] font-mono text-text-primary focus:outline-none focus:border-border-strong"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.durationField}
              </label>
              <input
                type="number"
                min={10}
                max={240}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] tabular-nums text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.maxDaysAheadField}
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={maxDaysAhead}
                onChange={(e) => setMaxDaysAhead(Number(e.target.value))}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] tabular-nums text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.bufferBeforeField}
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={bufferBefore}
                onChange={(e) => setBufferBefore(Number(e.target.value))}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] tabular-nums text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.bufferAfterField}
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={bufferAfter}
                onChange={(e) => setBufferAfter(Number(e.target.value))}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] tabular-nums text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.minNoticeField}
              </label>
              <input
                type="number"
                min={0}
                value={minNotice}
                onChange={(e) => setMinNotice(Number(e.target.value))}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] tabular-nums text-text-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.locationField}
              </label>
              <select
                value={locationType}
                onChange={(e) =>
                  setLocationType(e.target.value as AppointmentType['location_type'])
                }
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
              >
                {LOCATION_TYPES.map((loc) => (
                  <option key={loc} value={loc}>
                    {t.calendar.locations[loc]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.providerField}
              </label>
              <select
                value={meetingProvider}
                onChange={(e) =>
                  setMeetingProvider(e.target.value as AppointmentType['meeting_provider'])
                }
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
              >
                {MEETING_PROVIDERS.map((prov) => (
                  <option key={prov} value={prov}>
                    {t.calendar.providers[prov]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.preFormField}
              </label>
              <select
                value={preFormId}
                onChange={(e) => setPreFormId(e.target.value)}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
              >
                <option value="">{tt.noPreForm}</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {tt.localeField}
              </label>
              <select
                value={typeLocale}
                onChange={(e) => setTypeLocale(e.target.value === 'en' ? 'en' : 'es')}
                className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
              >
                <option value="es">Español (ES)</option>
                <option value="en">English (EN)</option>
              </select>
            </div>
          </div>

          <p className="text-[11.5px] text-text-muted">{tt.phaseBProviderNote}</p>

          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-text-primary cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            <span>{tt.activeToggle}</span>
          </label>

          {error && (
            <p className="text-[12.5px] font-medium text-danger bg-danger/8 border border-danger/20 rounded-[var(--radius-control)] px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={busy}>
              {tt.saveAction}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
