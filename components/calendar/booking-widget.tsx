'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, Clock, Globe, RotateCcw } from 'lucide-react';
import type {
  Appointment,
  AppointmentType,
  AvailabilityRule,
  BlockedDate,
} from '@/types/database';
import {
  COMMON_TIMEZONES,
  computeAvailableSlots,
  detectBrowserTimezone,
  formatDateLabel,
  formatSlotTime,
  type AvailableSlot,
} from '@/domain/calendar';
import { bookAppointment, recordCalendarViewedEvent } from '@/services/calendar';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/utils';

interface BookingWidgetProps {
  appointmentType: AppointmentType;
  rules: AvailabilityRule[];
  blockedDates: BlockedDate[];
  appointments: Appointment[];
  mode: 'preview' | 'live';
  funnelId?: string | null;
  pageId?: string | null;
  showTitle?: boolean;
  accentColor?: string;
  borderRadius?: number;
  onBooked?: (appointment: Appointment) => void;
  className?: string;
}

export function BookingWidget({
  appointmentType,
  rules,
  blockedDates,
  appointments,
  mode,
  funnelId,
  pageId,
  showTitle = true,
  accentColor = '#181818',
  borderRadius = 10,
  onBooked,
  className,
}: BookingWidgetProps) {
  const dict = getDictionary(appointmentType.locale);
  const bt = dict.calendar.booking;
  const lt = dict.calendar.locations;

  const [inviteeTimezone, setInviteeTimezone] = useState<string>(() => detectBrowserTimezone());
  const [selectedDateKey, setSelectedDateKey] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [newlyBooked, setNewlyBooked] = useState<Appointment[]>([]);
  const [confirmedSlot, setConfirmedSlot] = useState<{
    startsAtIso: string;
    inviteeName: string;
    simulated: boolean;
  } | null>(null);

  const viewedRef = useRef<string | null>(null);

  const effectiveAppointments = useMemo(() => {
    if (newlyBooked.length === 0) return appointments;
    const map = new Map<string, Appointment>();
    for (const a of appointments) map.set(a.id, a);
    for (const a of newlyBooked) map.set(a.id, a);
    return Array.from(map.values());
  }, [appointments, newlyBooked]);

  useEffect(() => {
    if (mode !== 'live' || viewedRef.current === appointmentType.id) return;
    viewedRef.current = appointmentType.id;
    void recordCalendarViewedEvent({
      organizationId: appointmentType.organization_id,
      appointmentTypeId: appointmentType.id,
      funnelId,
      pageId,
    });
  }, [mode, appointmentType.id, appointmentType.organization_id, funnelId, pageId]);

  const timezoneOptions = useMemo(() => {
    const set = new Set<string>(COMMON_TIMEZONES);
    if (inviteeTimezone) set.add(inviteeTimezone);
    return Array.from(set);
  }, [inviteeTimezone]);

  const slotsByDay = useMemo(
    () =>
      computeAvailableSlots({
        appointmentType,
        rules,
        blockedDates,
        existingAppointments: effectiveAppointments,
        inviteeTimezone,
      }),
    [appointmentType, rules, blockedDates, effectiveAppointments, inviteeTimezone],
  );

  const availableDates = useMemo(() => Object.keys(slotsByDay).sort(), [slotsByDay]);
  const activeDateKey =
    selectedDateKey && slotsByDay[selectedDateKey] ? selectedDateKey : (availableDates[0] ?? '');
  const activeSlots = activeDateKey ? (slotsByDay[activeDateKey] ?? []) : [];

  const radiusStyle = { borderRadius: `${Math.min(Math.max(borderRadius, 0), 20)}px` };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot || submitting) return;
    const cleanFirst = firstName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanFirst || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(bt.requiredError);
      return;
    }

    setError(null);
    if (mode === 'preview') {
      setConfirmedSlot({
        startsAtIso: selectedSlot.startsAtIso,
        inviteeName: `${cleanFirst} ${lastName.trim()}`.trim(),
        simulated: true,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await bookAppointment({
        appointmentType,
        startsAtIso: selectedSlot.startsAtIso,
        endsAtIso: selectedSlot.endsAtIso,
        inviteeTimezone,
        firstName: cleanFirst,
        lastName: lastName.trim(),
        email: cleanEmail,
        phone: phone.trim() || undefined,
        funnelId,
        pageId,
      });
      if (!res.ok) {
        setError(res.reason === 'slot_conflict' ? bt.conflictError : bt.requiredError);
        setSelectedSlot(null);
        return;
      }
      setNewlyBooked((prev) =>
        prev.some((a) => a.id === res.appointment.id) ? prev : [...prev, res.appointment],
      );
      setConfirmedSlot({
        startsAtIso: res.appointment.starts_at,
        inviteeName: `${cleanFirst} ${lastName.trim()}`.trim(),
        simulated: false,
      });
      onBooked?.(res.appointment);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setConfirmedSlot(null);
    setSelectedSlot(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setError(null);
  };

  if (confirmedSlot) {
    return (
      <div
        className={cn(
          'w-full bg-white border border-[#DFDFDF] p-6 flex flex-col gap-4 text-[#0D0D0D]',
          className,
        )}
        style={radiusStyle}
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="flex flex-col gap-1 min-w-0">
            <h3 className="text-[17px] font-semibold leading-snug">{bt.confirmedTitle}</h3>
            <p className="text-[13px] text-[#5D5D5D]">{bt.confirmedSubtitle}</p>
            {confirmedSlot.simulated && (
              <span className="mt-1 inline-flex w-fit items-center rounded-[6px] bg-amber-100 text-amber-900 px-2 py-0.5 text-[11.5px] font-semibold">
                {bt.simulatedBadge}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-[8px] bg-[#F7F7F7] border border-[#E5E5E5] p-4 flex flex-col gap-1.5 text-[13px]">
          <span className="font-semibold text-[#0D0D0D]">{appointmentType.name}</span>
          <span className="text-[#333333]">
            {new Intl.DateTimeFormat(appointmentType.locale === 'en' ? 'en-US' : 'es-ES', {
              timeZone: inviteeTimezone,
              dateStyle: 'full',
              timeStyle: 'short',
            }).format(new Date(confirmedSlot.startsAtIso))}
          </span>
          <span className="text-[12px] text-[#5D5D5D]">
            {inviteeTimezone} · {appointmentType.duration_minutes} min · {lt[appointmentType.location_type]}
          </span>
          <span className="text-[12px] text-[#5D5D5D]">{confirmedSlot.inviteeName}</span>
        </div>

        <p className="text-[12px] text-[#666666]">{bt.phaseBNote}</p>

        <div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#333333] hover:text-[#0D0D0D] underline underline-offset-2 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{bt.bookAnother}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-full bg-white border border-[#DFDFDF] p-5 flex flex-col gap-4 text-[#0D0D0D]',
        className,
      )}
      style={radiusStyle}
    >
      {showTitle && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFEFEF] pb-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Calendar className="h-4.5 w-4.5 text-[#0D0D0D] shrink-0" strokeWidth={1.75} />
              <h3 className="text-[16px] font-semibold leading-snug">{appointmentType.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5D5D5D]">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                {appointmentType.duration_minutes} min
              </span>
              <span>·</span>
              <span>{lt[appointmentType.location_type]}</span>
            </div>
          </div>

          <label className="inline-flex items-center gap-1.5 text-[12px] text-[#5D5D5D]">
            <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <select
              value={inviteeTimezone}
              aria-label={bt.timezoneLabel}
              onChange={(e) => {
                setInviteeTimezone(e.target.value);
                setSelectedSlot(null);
              }}
              className="h-8 rounded-[6px] border border-[#DFDFDF] bg-[#FAFAFA] px-2 text-[12px] text-[#0D0D0D] focus:outline-none"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {selectedSlot ? (
        <form onSubmit={(e) => void handleConfirm(e)} className="flex flex-col gap-3.5" noValidate>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-[#F7F7F7] border border-[#E5E5E5] px-3.5 py-2.5 text-[13px]">
            <div className="flex flex-col">
              <span className="font-semibold text-[#0D0D0D]">
                {formatDateLabel(selectedSlot.dateKeyInInviteeTz, appointmentType.locale)} ·{' '}
                {formatSlotTime(selectedSlot.startsAtIso, inviteeTimezone, appointmentType.locale)}
              </span>
              <span className="text-[11.5px] text-[#5D5D5D]">{inviteeTimezone}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedSlot(null);
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#333333] hover:text-[#0D0D0D] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{bt.changeSlot}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-[#0D0D0D]">
                {bt.firstNameLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="h-10 rounded-[8px] border border-[#DFDFDF] bg-white px-3 text-[13.5px] text-[#0D0D0D] focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-[#0D0D0D]">{bt.lastNameLabel}</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="h-10 rounded-[8px] border border-[#DFDFDF] bg-white px-3 text-[13.5px] text-[#0D0D0D] focus:outline-none focus:border-[#181818]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-[#0D0D0D]">
                {bt.emailLabel} <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 rounded-[8px] border border-[#DFDFDF] bg-white px-3 text-[13.5px] text-[#0D0D0D] focus:outline-none focus:border-[#181818]"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-[#0D0D0D]">{bt.phoneLabel}</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 rounded-[8px] border border-[#DFDFDF] bg-white px-3 text-[13.5px] text-[#0D0D0D] focus:outline-none focus:border-[#181818]"
              />
            </div>
          </div>

          {error && (
            <p className="text-[12.5px] font-medium text-red-600">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-10 px-5 text-[13.5px] font-semibold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer w-fit"
            style={{ backgroundColor: accentColor, ...radiusStyle }}
          >
            {submitting ? bt.booking : bt.confirmButton}
          </button>
        </form>
      ) : availableDates.length === 0 ? (
        <div className="rounded-[8px] border border-dashed border-[#DFDFDF] bg-[#FAFAFA] p-6 text-center flex flex-col gap-1">
          <p className="text-[14px] font-semibold text-[#0D0D0D]">{bt.noSlotsTitle}</p>
          <p className="text-[12.5px] text-[#5D5D5D]">{bt.noSlotsBody}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr] gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-[#5D5D5D]">{bt.selectDate}</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
              {availableDates.slice(0, 21).map((dateKey) => {
                const active = dateKey === activeDateKey;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(dateKey)}
                    className={cn(
                      'px-2.5 py-2 rounded-[8px] border text-[12px] font-semibold text-center cursor-pointer transition-colors capitalize',
                      active
                        ? 'text-white border-transparent'
                        : 'border-[#DFDFDF] bg-white text-[#0D0D0D] hover:bg-[#F5F5F5]',
                    )}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    {formatDateLabel(dateKey, appointmentType.locale)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-[#5D5D5D]">{bt.selectTime}</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
              {activeSlots.map((slot) => (
                <button
                  key={slot.startsAtIso}
                  type="button"
                  onClick={() => {
                    setSelectedSlot(slot);
                    setError(null);
                  }}
                  className="h-9 px-2 rounded-[8px] border border-[#DFDFDF] bg-white text-[12.5px] font-semibold text-[#0D0D0D] hover:border-[#181818] hover:bg-[#F5F5F5] tabular-nums cursor-pointer transition-colors"
                >
                  {formatSlotTime(slot.startsAtIso, inviteeTimezone, appointmentType.locale)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {error && !selectedSlot && (
        <p className="text-[12.5px] font-medium text-red-600">{error}</p>
      )}
    </div>
  );
}
