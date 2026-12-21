'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FlaskConical,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Appointment,
  AppointmentType,
  AvailabilityRule,
  BlockedDate,
  Contact,
  Form,
} from '@/types/database';
import {
  COMMON_TIMEZONES,
  computeAvailableSlots,
  computeCalendarMetrics,
  formatDateLabel,
  formatSlotTime,
  type AvailableSlot,
} from '@/domain/calendar';
import {
  addBlockedDate,
  createAppointmentType,
  deleteAppointmentType,
  deleteBlockedDate,
  duplicateAppointmentType,
  rescheduleAppointment,
  saveAppointmentType,
  saveWeeklyAvailability,
  updateAppointmentStatus,
} from '@/services/calendar';
import { localRepositories } from '@/repositories/local';
import { useApp } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { AppointmentTypeModal } from './appointment-type-modal';
import { BookingWidget } from './booking-widget';
import { formatMessage } from '@/i18n';
import { cn } from '@/lib/utils';

type CalendarTab = 'appointments' | 'types' | 'availability' | 'preview';

interface CalendarViewProps {
  appointmentTypes: AppointmentType[];
  appointments: Appointment[];
  contacts: Contact[];
  forms: Form[];
  onDataChanged: () => Promise<void>;
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

interface WeeklyDayDraft {
  weekday: number;
  is_active: boolean;
  start_time: string;
  end_time: string;
}

function buildWeeklyDraft(rules: AvailabilityRule[], typeId: string): {
  timezone: string;
  days: WeeklyDayDraft[];
} {
  const matching = rules.filter((r) => r.appointment_type_id === typeId);
  const byWeekday = new Map<number, AvailabilityRule>();
  for (const r of matching) byWeekday.set(r.weekday, r);
  const fallbackTz = matching[0]?.timezone || rules[0]?.timezone || 'America/Lima';

  return {
    timezone: fallbackTz,
    days: WEEKDAY_ORDER.map((wd) => {
      const existing = byWeekday.get(wd);
      return {
        weekday: wd,
        is_active: existing ? existing.is_active : wd >= 1 && wd <= 5,
        start_time: existing?.start_time ?? '09:00',
        end_time: existing?.end_time ?? '17:00',
      };
    }),
  };
}

export function CalendarView({
  appointmentTypes,
  appointments,
  contacts,
  forms,
  onDataChanged,
}: CalendarViewProps) {
  const { session, t, locale, pushToast } = useApp();
  const orgId = session?.organization.id ?? '';
  const userId = session?.user.id ?? '';

  const [tab, setTab] = useState<CalendarTab>('appointments');
  const [rules, setRules] = useState<AvailabilityRule[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Appointment['status']>('all');

  const [typeModalState, setTypeModalState] = useState<{
    open: boolean;
    editing: AppointmentType | null;
  }>({ open: false, editing: null });
  const [deleteTypeTarget, setDeleteTypeTarget] = useState<AppointmentType | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rescheduleSlot, setRescheduleSlot] = useState<AvailableSlot | null>(null);

  const [selectedAvailTypeId, setSelectedAvailTypeId] = useState<string>('');
  const [scheduleTz, setScheduleTz] = useState<string>('America/Lima');
  const [scheduleDays, setScheduleDays] = useState<WeeklyDayDraft[]>(() =>
    WEEKDAY_ORDER.map((wd) => ({
      weekday: wd,
      is_active: wd >= 1 && wd <= 5,
      start_time: '09:00',
      end_time: '17:00',
    })),
  );
  const [blockStart, setBlockStart] = useState('');
  const [blockEnd, setBlockEnd] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [blockError, setBlockError] = useState<string | null>(null);
  const [previewTypeId, setPreviewTypeId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const reloadRulesAndBlocks = async (targetOrgId: string) => {
    const [loadedRules, loadedBlocks] = await Promise.all([
      localRepositories.availabilityRules.listByOrganization(targetOrgId),
      localRepositories.blockedDates.listByOrganization(targetOrgId),
    ]);
    setRules(loadedRules);
    setBlockedDates(loadedBlocks.sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
    return { loadedRules, loadedBlocks };
  };

  useEffect(() => {
    if (!orgId) return;
    let active = true;
    Promise.all([
      localRepositories.availabilityRules.listByOrganization(orgId),
      localRepositories.blockedDates.listByOrganization(orgId),
    ])
      .then(([loadedRules, loadedBlocks]) => {
        if (!active) return;
        setRules(loadedRules);
        setBlockedDates(loadedBlocks.sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
        const firstTypeId = appointmentTypes[0]?.id ?? '';
        if (firstTypeId) {
          const draft = buildWeeklyDraft(loadedRules, firstTypeId);
          setSelectedAvailTypeId((prev) => prev || firstTypeId);
          setPreviewTypeId((prev) => prev || firstTypeId);
          setScheduleTz(draft.timezone);
          setScheduleDays(draft.days);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [orgId, appointmentTypes]);

  const effectiveAvailTypeId =
    selectedAvailTypeId && appointmentTypes.some((a) => a.id === selectedAvailTypeId)
      ? selectedAvailTypeId
      : (appointmentTypes[0]?.id ?? '');

  const effectivePreviewTypeId =
    previewTypeId && appointmentTypes.some((a) => a.id === previewTypeId)
      ? previewTypeId
      : (appointmentTypes[0]?.id ?? '');

  const metrics = useMemo(() => computeCalendarMetrics(appointments), [appointments]);

  const contactsById = useMemo(() => {
    const map = new Map<string, Contact>();
    for (const c of contacts) map.set(c.id, c);
    return map;
  }, [contacts]);

  const typesById = useMemo(() => {
    const map = new Map<string, AppointmentType>();
    for (const a of appointmentTypes) map.set(a.id, a);
    return map;
  }, [appointmentTypes]);

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        const contact = contactsById.get(a.contact_id);
        const type = typesById.get(a.appointment_type_id);
        const contactName = contact && !contact.is_locked_by_plan
          ? `${contact.first_name} ${contact.last_name} ${contact.email ?? ''}`.toLowerCase()
          : '';
        const typeName = type?.name.toLowerCase() ?? '';
        return contactName.includes(q) || typeName.includes(q);
      })
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  }, [appointments, statusFilter, search, contactsById, typesById]);

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleTarget) return [];
    const type = typesById.get(rescheduleTarget.appointment_type_id);
    if (!type) return [];
    const byDay = computeAvailableSlots({
      appointmentType: type,
      rules,
      blockedDates,
      existingAppointments: appointments,
      inviteeTimezone: rescheduleTarget.invitee_timezone || 'America/Lima',
      ignoreAppointmentId: rescheduleTarget.id,
    });
    return Object.keys(byDay)
      .sort()
      .flatMap((key) => byDay[key])
      .slice(0, 18);
  }, [rescheduleTarget, typesById, rules, blockedDates, appointments]);

  const handleSelectAvailType = (nextTypeId: string) => {
    setSelectedAvailTypeId(nextTypeId);
    const draft = buildWeeklyDraft(rules, nextTypeId);
    setScheduleTz(draft.timezone);
    setScheduleDays(draft.days);
  };

  const handleSaveType = async (draft: {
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
  }) => {
    if (!orgId) return;
    if (draft.id) {
      const existing = typesById.get(draft.id);
      if (!existing) return;
      await saveAppointmentType({
        ...existing,
        ...draft,
        id: existing.id,
      });
      pushToast(t.calendar.toasts.typeSaved, 'success');
    } else {
      const created = await createAppointmentType({
        organizationId: orgId,
        userId,
        name: draft.name,
        durationMinutes: draft.duration_minutes,
        timezone: scheduleTz || 'America/Lima',
        locale: draft.locale,
      });
      await saveAppointmentType({
        ...created,
        slug: draft.slug,
        buffer_before_minutes: draft.buffer_before_minutes,
        buffer_after_minutes: draft.buffer_after_minutes,
        min_notice_minutes: draft.min_notice_minutes,
        max_days_ahead: draft.max_days_ahead,
        location_type: draft.location_type,
        meeting_provider: draft.meeting_provider,
        pre_form_id: draft.pre_form_id,
        is_active: draft.is_active,
      });
      pushToast(t.calendar.toasts.typeCreated, 'success');
    }
    await onDataChanged();
    await reloadRulesAndBlocks(orgId);
  };

  const handleDuplicateType = async (type: AppointmentType) => {
    if (busy) return;
    setBusy(true);
    try {
      await duplicateAppointmentType(type, userId, t.calendar.types.copySuffix);
      await onDataChanged();
      await reloadRulesAndBlocks(orgId);
      pushToast(t.calendar.toasts.typeDuplicated, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteType = async () => {
    if (!deleteTypeTarget || !orgId || busy) return;
    setBusy(true);
    try {
      await deleteAppointmentType(orgId, deleteTypeTarget.id);
      setDeleteTypeTarget(null);
      await onDataChanged();
      await reloadRulesAndBlocks(orgId);
      pushToast(t.calendar.toasts.typeDeleted, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyBookingLink = async (slug: string) => {
    const url =
      typeof window !== 'undefined' ? `${window.location.origin}/book/${slug}` : `/book/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast(t.calendar.toasts.linkCopied, 'success');
    } catch {
      pushToast(url, 'neutral');
    }
  };

  const handleSaveSchedule = async () => {
    if (!orgId || !effectiveAvailTypeId || busy) return;
    setBusy(true);
    try {
      await saveWeeklyAvailability({
        organizationId: orgId,
        userId,
        appointmentTypeId: effectiveAvailTypeId,
        timezone: scheduleTz,
        days: scheduleDays,
      });
      await reloadRulesAndBlocks(orgId);
      pushToast(t.calendar.toasts.scheduleSaved, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockStart || !blockEnd) return;
    const startMs = new Date(blockStart).getTime();
    const endMs = new Date(blockEnd).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      setBlockError(t.calendar.availability.invalidRange);
      return;
    }
    setBlockError(null);
    setBusy(true);
    try {
      await addBlockedDate({
        organizationId: orgId,
        userId,
        startsAtIso: new Date(startMs).toISOString(),
        endsAtIso: new Date(endMs).toISOString(),
        reason: blockReason,
      });
      setBlockStart('');
      setBlockEnd('');
      setBlockReason('');
      await reloadRulesAndBlocks(orgId);
      pushToast(t.calendar.toasts.blockAdded, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteBlockedDate(orgId, id);
      await reloadRulesAndBlocks(orgId);
      pushToast(t.calendar.toasts.blockDeleted, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickStatus = async (appt: Appointment, status: Appointment['status']) => {
    if (busy) return;
    setBusy(true);
    try {
      await updateAppointmentStatus({ appointment: appt, status });
      await onDataChanged();
      pushToast(t.calendar.toasts.statusUpdated, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || busy) return;
    setBusy(true);
    try {
      await updateAppointmentStatus({
        appointment: cancelTarget,
        status: 'canceled',
        cancelReason,
      });
      setCancelTarget(null);
      setCancelReason('');
      await onDataChanged();
      pushToast(t.calendar.toasts.statusUpdated, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot || busy) return;
    const type = typesById.get(rescheduleTarget.appointment_type_id);
    if (!type) return;
    setBusy(true);
    try {
      const res = await rescheduleAppointment({
        appointment: rescheduleTarget,
        appointmentType: type,
        startsAtIso: rescheduleSlot.startsAtIso,
        endsAtIso: rescheduleSlot.endsAtIso,
        inviteeTimezone: rescheduleTarget.invitee_timezone || 'America/Lima',
      });
      if (!res.ok) {
        pushToast(t.calendar.booking.conflictError, 'warning');
        return;
      }
      setRescheduleTarget(null);
      setRescheduleSlot(null);
      await onDataChanged();
      pushToast(t.calendar.toasts.rescheduled, 'success');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: CalendarTab; label: string; icon: typeof Calendar }> = [
    { id: 'appointments', label: t.calendar.tabs.appointments, icon: CalendarClock },
    { id: 'types', label: t.calendar.tabs.types, icon: Calendar },
    { id: 'availability', label: t.calendar.tabs.availability, icon: Clock },
    { id: 'preview', label: t.calendar.tabs.preview, icon: FlaskConical },
  ];

  const previewType = effectivePreviewTypeId ? typesById.get(effectivePreviewTypeId) : undefined;

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col gap-2 min-w-0">
          <span className="w-fit inline-flex items-center rounded-[var(--radius-control)] bg-surface-inset px-2.5 py-1 text-[11.5px] font-semibold text-text-secondary">
            {t.calendar.badge}
          </span>
          <h1 className="text-[24px] font-semibold tracking-tight text-text-primary">
            {t.calendar.title}
          </h1>
          <p className="text-[13.5px] text-text-secondary max-w-[68ch]">{t.calendar.subtitle}</p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setTypeModalState({ open: true, editing: null })}
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          {t.calendar.types.createButton}
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.calendar.kpis.scheduled}</span>
          <span className="text-[24px] font-semibold tabular-nums text-text-primary">
            {metrics.scheduled}
          </span>
        </div>
        <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.calendar.kpis.completed}</span>
          <span className="text-[24px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {metrics.completed}
          </span>
        </div>
        <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.calendar.kpis.noShow}</span>
          <span className="text-[24px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">
            {metrics.noShow}
          </span>
        </div>
        <div className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-card p-4 flex flex-col gap-1">
          <span className="text-[12px] text-text-secondary">{t.calendar.kpis.canceled}</span>
          <span className="text-[24px] font-semibold tabular-nums text-text-secondary">
            {metrics.canceled}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-card)] bg-surface-panel p-1.5 border border-border-subtle">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'h-9 px-3.5 rounded-[var(--radius-control)] inline-flex items-center gap-2 text-[13px] font-semibold transition-colors cursor-pointer',
                active
                  ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                  : 'text-text-secondary hover:text-text-primary hover:bg-state-hover',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.65} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: APPOINTMENTS */}
      {tab === 'appointments' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="h-4 w-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.65}
              />
              <input
                type="search"
                value={search}
                placeholder={t.calendar.appointments.searchPlaceholder}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-card pl-9 pr-3 text-[13px] text-text-primary focus:outline-none focus:border-border-strong"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-[var(--radius-control)] bg-surface-panel p-1 border border-border-subtle">
              {(['all', 'scheduled', 'completed', 'no_show', 'canceled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    'h-7 px-2.5 rounded-[6px] text-[12px] font-semibold cursor-pointer transition-colors',
                    statusFilter === st
                      ? 'bg-surface-card text-text-primary shadow-sm border border-border-subtle'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {t.calendar.appointments.filters[st]}
                </button>
              ))}
            </div>
          </div>

          {appointments.length === 0 ? (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-border-subtle bg-surface-panel p-12 text-center flex flex-col gap-1">
              <p className="text-[15px] font-semibold text-text-primary">
                {t.calendar.appointments.emptyTitle}
              </p>
              <p className="text-[13px] text-text-secondary max-w-md mx-auto">
                {t.calendar.appointments.emptyBody}
              </p>
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-panel p-8 text-center text-[13px] text-text-secondary">
              {t.calendar.appointments.noMatches}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-surface-panel border-b border-border-subtle text-[12px] text-text-secondary">
                  <tr>
                    <th className="py-2.5 px-3.5 font-semibold">
                      {t.calendar.appointments.dateCol}
                    </th>
                    <th className="py-2.5 px-3.5 font-semibold">
                      {t.calendar.appointments.contactCol}
                    </th>
                    <th className="py-2.5 px-3.5 font-semibold">
                      {t.calendar.appointments.typeCol}
                    </th>
                    <th className="py-2.5 px-3.5 font-semibold">
                      {t.calendar.appointments.statusCol}
                    </th>
                    <th className="py-2.5 px-3.5 font-semibold text-right">
                      {t.calendar.appointments.actionsCol}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredAppointments.map((appt) => {
                    const contact = contactsById.get(appt.contact_id);
                    const type = typesById.get(appt.appointment_type_id);
                    const tz = appt.invitee_timezone || 'America/Lima';

                    return (
                      <tr key={appt.id} className="hover:bg-surface-panel/50">
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-semibold text-text-primary tabular-nums">
                              {new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
                                timeZone: tz,
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              }).format(new Date(appt.starts_at))}
                            </span>
                            <span className="text-[11.5px] text-text-muted">{tz}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          {contact?.is_locked_by_plan ? (
                            <span className="inline-flex items-center gap-1.5 text-[12px] text-amber-700 dark:text-amber-300 font-medium">
                              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                              {t.calendar.appointments.lockedContact}
                            </span>
                          ) : contact ? (
                            <div className="flex flex-col">
                              <span className="font-semibold text-text-primary">
                                {`${contact.first_name} ${contact.last_name}`.trim()}
                              </span>
                              {contact.email && (
                                <span className="text-[12px] text-text-muted">{contact.email}</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-text-secondary">
                          {type?.name ?? '—'}
                        </td>
                        <td className="py-3 px-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11.5px] font-semibold',
                              appt.status === 'completed'
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : appt.status === 'scheduled'
                                  ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                                  : appt.status === 'no_show'
                                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                    : 'bg-surface-inset text-text-secondary',
                            )}
                          >
                            {t.calendar.statuses[appt.status]}
                          </span>
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            {appt.status === 'scheduled' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleQuickStatus(appt, 'completed')}
                                  title={t.calendar.appointments.markCompleted}
                                  className="h-7 px-2 rounded-[6px] border border-border-subtle hover:bg-state-hover text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  <span className="hidden xl:inline">
                                    {t.calendar.appointments.markCompleted}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleQuickStatus(appt, 'no_show')}
                                  title={t.calendar.appointments.markNoShow}
                                  className="h-7 px-2 rounded-[6px] border border-border-subtle hover:bg-state-hover text-[11.5px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <UserX className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  <span className="hidden xl:inline">
                                    {t.calendar.appointments.markNoShow}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setRescheduleTarget(appt);
                                    setRescheduleSlot(null);
                                  }}
                                  title={t.calendar.appointments.reschedule}
                                  className="h-7 px-2 rounded-[6px] border border-border-subtle hover:bg-state-hover text-[11.5px] font-semibold text-text-secondary inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setCancelTarget(appt);
                                    setCancelReason('');
                                  }}
                                  title={t.calendar.appointments.cancel}
                                  className="h-7 px-2 rounded-[6px] border border-border-subtle hover:bg-danger/10 text-[11.5px] font-semibold text-danger inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: APPOINTMENT TYPES */}
      {tab === 'types' && (
        <>
          {appointmentTypes.length === 0 ? (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-border-subtle bg-surface-panel p-12 text-center flex flex-col items-center gap-3">
              <Calendar className="h-8 w-8 text-text-muted" strokeWidth={1.5} />
              <p className="text-[15px] font-semibold text-text-primary">
                {t.calendar.types.emptyTitle}
              </p>
              <p className="text-[13px] text-text-secondary max-w-md">
                {t.calendar.types.emptyBody}
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setTypeModalState({ open: true, editing: null })}
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                {t.calendar.types.createButton}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {appointmentTypes.map((type) => (
                <div
                  key={type.id}
                  className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-[6px] bg-surface-inset px-2 py-0.5 text-[11.5px] font-semibold text-text-secondary">
                        {formatMessage(t.calendar.types.durationLabel, {
                          minutes: type.duration_minutes,
                        })}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-[6px] px-2 py-0.5 text-[11.5px] font-semibold',
                          type.is_active
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-surface-inset text-text-secondary',
                        )}
                      >
                        {type.is_active ? t.calendar.types.active : t.calendar.types.inactive}
                      </span>
                    </div>

                    <h2 className="text-[16px] font-semibold text-text-primary leading-snug truncate">
                      {type.name}
                    </h2>
                    <span className="text-[12px] font-mono text-text-muted truncate">
                      /book/{type.slug}
                    </span>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-text-secondary">
                      <span>{t.calendar.locations[type.location_type]}</span>
                      <span>·</span>
                      <span>
                        {formatMessage(t.calendar.types.buffersLabel, {
                          before: type.buffer_before_minutes,
                          after: type.buffer_after_minutes,
                        })}
                      </span>
                      <span>·</span>
                      <span>
                        {formatMessage(t.calendar.types.noticeLabel, {
                          minutes: type.min_notice_minutes,
                        })}
                      </span>
                      <span>·</span>
                      <span>
                        {formatMessage(t.calendar.types.daysAheadLabel, {
                          days: type.max_days_ahead,
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 pt-3 border-t border-border-subtle">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => void handleCopyBookingLink(type.slug)}
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.calendar.types.copyLink}
                      </Button>
                      <Link
                        href={`/book/${type.slug}`}
                        className="h-8 px-3 rounded-[var(--radius-control)] surface-ring text-[12.5px] font-semibold text-text-primary hover:bg-state-hover inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.calendar.types.openPublic}
                      </Link>
                    </div>
                    <div className="flex items-center justify-between">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setTypeModalState({ open: true, editing: type })}
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {t.calendar.types.edit}
                      </Button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDuplicateType(type)}
                          aria-label={t.calendar.types.duplicate}
                          className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-text-secondary hover:bg-state-hover cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteTypeTarget(type)}
                          aria-label={t.calendar.types.delete}
                          className="h-7 w-7 rounded-[6px] inline-flex items-center justify-center text-danger hover:bg-danger/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 3: AVAILABILITY */}
      {tab === 'availability' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-5 items-start">
          {/* Weekly schedule */}
          <div className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-[16px] font-semibold text-text-primary">
                {t.calendar.availability.weeklyTitle}
              </h2>
              <p className="text-[13px] text-text-secondary">
                {t.calendar.availability.weeklySubtitle}
              </p>
            </div>

            {appointmentTypes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-text-secondary">
                    {t.calendar.availability.selectTypeLabel}
                  </label>
                  <select
                    value={effectiveAvailTypeId}
                    onChange={(e) => handleSelectAvailType(e.target.value)}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                  >
                    {appointmentTypes.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-medium text-text-secondary">
                    {t.calendar.availability.timezoneLabel}
                  </label>
                  <select
                    value={scheduleTz}
                    onChange={(e) => setScheduleTz(e.target.value)}
                    className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {scheduleDays.map((day, idx) => {
                const wdKey = String(day.weekday) as keyof typeof t.calendar.weekdays;
                return (
                  <div
                    key={day.weekday}
                    className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <label className="inline-flex items-center gap-2.5 min-w-[140px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={day.is_active}
                        onChange={(e) =>
                          setScheduleDays((prev) =>
                            prev.map((d, i) =>
                              i === idx ? { ...d, is_active: e.target.checked } : d,
                            ),
                          )
                        }
                        className="h-4 w-4 accent-[var(--color-accent)]"
                      />
                      <span className="text-[13.5px] font-semibold text-text-primary">
                        {t.calendar.weekdays[wdKey]}
                      </span>
                    </label>

                    {day.is_active ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          value={day.start_time}
                          onChange={(e) =>
                            setScheduleDays((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, start_time: e.target.value } : d,
                              ),
                            )
                          }
                          className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12.5px] text-text-primary tabular-nums"
                        />
                        <span className="text-text-muted">—</span>
                        <input
                          type="time"
                          value={day.end_time}
                          onChange={(e) =>
                            setScheduleDays((prev) =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, end_time: e.target.value } : d,
                              ),
                            )
                          }
                          className="h-8 rounded-[6px] border border-border-subtle bg-surface-card px-2 text-[12.5px] text-text-primary tabular-nums"
                        />
                      </div>
                    ) : (
                      <span className="text-[12px] text-text-muted">
                        {t.calendar.availability.unavailableDay}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <Button
                variant="primary"
                size="sm"
                loading={busy}
                disabled={!effectiveAvailTypeId}
                onClick={() => void handleSaveSchedule()}
              >
                {busy ? t.calendar.availability.savingSchedule : t.calendar.availability.saveSchedule}
              </Button>
            </div>
          </div>

          {/* Blocked dates */}
          <div className="rounded-[var(--radius-panel)] border border-border-subtle bg-surface-card p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-[16px] font-semibold text-text-primary">
                {t.calendar.availability.blockedTitle}
              </h2>
              <p className="text-[13px] text-text-secondary">
                {t.calendar.availability.blockedSubtitle}
              </p>
            </div>

            <form onSubmit={(e) => void handleAddBlock(e)} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-text-secondary">
                  {t.calendar.availability.blockStartLabel}
                </label>
                <input
                  type="datetime-local"
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  required
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-text-secondary">
                  {t.calendar.availability.blockEndLabel}
                </label>
                <input
                  type="datetime-local"
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  required
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-medium text-text-secondary">
                  {t.calendar.availability.blockReasonLabel}
                </label>
                <input
                  type="text"
                  value={blockReason}
                  placeholder={t.calendar.availability.blockReasonPlaceholder}
                  onChange={(e) => setBlockReason(e.target.value)}
                  className="h-9 rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 text-[13px] text-text-primary"
                />
              </div>
              {blockError && <p className="text-[12px] font-medium text-danger">{blockError}</p>}
              <Button type="submit" variant="secondary" size="sm" loading={busy} className="w-fit">
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                {t.calendar.availability.addBlock}
              </Button>
            </form>

            <div className="border-t border-border-subtle pt-3 flex flex-col gap-2">
              {blockedDates.length === 0 ? (
                <p className="text-[12.5px] text-text-muted">
                  {t.calendar.availability.emptyBlocked}
                </p>
              ) : (
                blockedDates.map((block) => (
                  <div
                    key={block.id}
                    className="rounded-[var(--radius-card)] border border-border-subtle bg-surface-panel px-3 py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="flex flex-col gap-0.5 text-[12px] min-w-0">
                      <span className="font-semibold text-text-primary tabular-nums">
                        {new Date(block.starts_at).toLocaleString()} —{' '}
                        {new Date(block.ends_at).toLocaleString()}
                      </span>
                      {block.reason && (
                        <span className="text-text-secondary truncate">{block.reason}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteBlock(block.id)}
                      className="text-[12px] font-semibold text-danger hover:underline cursor-pointer shrink-0"
                    >
                      {t.calendar.availability.deleteBlock}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PREVIEW BOOKING */}
      {tab === 'preview' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-[var(--radius-card)] bg-surface-panel border border-border-subtle px-4 py-3 text-[12.5px] text-text-secondary">
            {t.calendar.booking.previewBanner}
          </div>

          {appointmentTypes.length > 1 && (
            <select
              value={effectivePreviewTypeId}
              onChange={(e) => setPreviewTypeId(e.target.value)}
              className="h-9 max-w-xs rounded-[var(--radius-control)] border border-border-subtle bg-surface-card px-3 text-[13px] text-text-primary"
            >
              {appointmentTypes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          {previewType ? (
            <div className="w-full max-w-2xl mx-auto">
              <BookingWidget
                key={previewType.id}
                appointmentType={previewType}
                rules={rules}
                blockedDates={blockedDates}
                appointments={appointments}
                mode="preview"
              />
            </div>
          ) : (
            <div className="rounded-[var(--radius-panel)] border border-dashed border-border-subtle bg-surface-panel p-10 text-center text-[13px] text-text-secondary">
              {t.calendar.types.emptyBody}
            </div>
          )}
        </div>
      )}

      <p className="text-[12px] text-text-muted px-1">{t.calendar.nextBlockNote}</p>

      {/* Modals */}
      <AppointmentTypeModal
        key={typeModalState.editing?.id ?? (typeModalState.open ? 'new' : 'closed')}
        open={typeModalState.open}
        initial={typeModalState.editing}
        forms={forms}
        onClose={() => setTypeModalState({ open: false, editing: null })}
        onSave={handleSaveType}
      />

      <ConfirmDialog
        open={Boolean(deleteTypeTarget)}
        title={t.calendar.types.deleteTitle}
        description={formatMessage(t.calendar.types.deleteBody, {
          name: deleteTypeTarget?.name ?? '',
        })}
        confirmLabel={t.calendar.types.deleteConfirm}
        cancelLabel={t.common.cancel}
        destructive
        loading={busy}
        onConfirm={() => void handleConfirmDeleteType()}
        onCancel={() => setDeleteTypeTarget(null)}
      />

      {/* Cancel appointment modal with optional reason */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[17px] font-semibold text-text-primary">
                {t.calendar.appointments.cancelDialogTitle}
              </h2>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 rounded-[6px] hover:bg-state-hover text-text-secondary cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
            <p className="text-[13px] text-text-secondary">
              {t.calendar.appointments.cancelDialogBody}
            </p>
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-medium text-text-secondary">
                {t.calendar.appointments.cancelReasonLabel}
              </label>
              <textarea
                rows={2}
                value={cancelReason}
                placeholder={t.calendar.appointments.cancelReasonPlaceholder}
                onChange={(e) => setCancelReason(e.target.value)}
                className="rounded-[var(--radius-control)] border border-border-subtle bg-surface-panel px-3 py-2 text-[13px] text-text-primary"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setCancelTarget(null)}>
                {t.common.cancel}
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={busy}
                onClick={() => void handleConfirmCancel()}
              >
                {t.calendar.appointments.cancelConfirm}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-[var(--radius-panel)] surface-elevated-panel p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[17px] font-semibold text-text-primary">
                {t.calendar.appointments.rescheduleTitle}
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 rounded-[6px] hover:bg-state-hover text-text-secondary cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            {rescheduleSlots.length === 0 ? (
              <p className="text-[13px] text-text-secondary">
                {t.calendar.appointments.noSlotsToReschedule}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto">
                {rescheduleSlots.map((slot) => {
                  const selected = rescheduleSlot?.startsAtIso === slot.startsAtIso;
                  return (
                    <button
                      key={slot.startsAtIso}
                      type="button"
                      onClick={() => setRescheduleSlot(slot)}
                      className={cn(
                        'p-2.5 rounded-[var(--radius-control)] border text-[12px] font-semibold text-center cursor-pointer transition-colors',
                        selected
                          ? 'bg-accent text-text-inverse border-transparent'
                          : 'border-border-subtle bg-surface-panel text-text-primary hover:bg-state-hover',
                      )}
                    >
                      <div className="capitalize">{formatDateLabel(slot.dateKeyInInviteeTz, locale)}</div>
                      <div className="tabular-nums opacity-85">
                        {formatSlotTime(
                          slot.startsAtIso,
                          rescheduleTarget.invitee_timezone || 'America/Lima',
                          locale,
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setRescheduleTarget(null)}>
                {t.common.cancel}
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={busy}
                disabled={!rescheduleSlot}
                onClick={() => void handleConfirmReschedule()}
              >
                {t.calendar.appointments.rescheduleConfirm}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
