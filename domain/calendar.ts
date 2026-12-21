import type {
  Appointment,
  AppointmentType,
  AvailabilityRule,
  BlockedDate,
} from '@/types/database';
import { slugifyResourceName } from '@/domain/builder/library';

export const COMMON_TIMEZONES = [
  'America/Lima',
  'America/Bogota',
  'America/Mexico_City',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/Madrid',
  'UTC',
] as const;

export const LOCATION_TYPES: readonly AppointmentType['location_type'][] = [
  'video',
  'phone',
  'in_person',
  'custom',
] as const;

export const MEETING_PROVIDERS: readonly AppointmentType['meeting_provider'][] = [
  'none',
  'google_meet',
  'zoom',
] as const;

export const APPOINTMENT_STATUSES: readonly Appointment['status'][] = [
  'scheduled',
  'completed',
  'no_show',
  'canceled',
] as const;

export function detectBrowserTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.trim() ? tz : 'America/Lima';
  } catch {
    return 'America/Lima';
  }
}

export function generateUniqueAppointmentSlug(
  desired: string,
  allTypes: AppointmentType[],
  currentId?: string,
): string {
  const taken = new Set<string>();
  for (const item of allTypes) {
    if (currentId && item.id === currentId) continue;
    taken.add(item.slug.trim().toLowerCase());
  }
  const base = slugifyResourceName(desired || 'cita') || 'cita';
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

/**
 * Convierte una fecha (YYYY-MM-DD) y hora (HH:mm) interpretadas en `timeZone`
 * a un timestamp UTC (ms). Evita dependencias externas de fechas.
 */
export function zonedDateTimeToUtcMs(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const utcGuess = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);

  const getOffsetMs = (tsMs: number): number => {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = dtf.formatToParts(new Date(tsMs));
    const map: Record<string, number> = {};
    for (const part of parts) {
      if (part.type !== 'literal') {
        map[part.type] = Number(part.value);
      }
    }
    const hour = map.hour === 24 ? 0 : (map.hour ?? 0);
    const asUtc = Date.UTC(
      map.year ?? y,
      (map.month ?? m) - 1,
      map.day ?? d,
      hour,
      map.minute ?? mm,
      map.second ?? 0,
      0,
    );
    return asUtc - tsMs;
  };

  const firstOffset = getOffsetMs(utcGuess);
  const candidate = utcGuess - firstOffset;
  const secondOffset = getOffsetMs(candidate);
  return utcGuess - secondOffset;
}

export function formatDateKeyInZone(tsMs: number, timeZone: string): string {
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return dtf.format(new Date(tsMs));
}

export function getWeekdayInZone(dateStr: string, timeZone: string): number {
  const utcNoon = zonedDateTimeToUtcMs(dateStr, '12:00', timeZone);
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  }).format(new Date(utcNoon));
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[label] ?? 0;
}

export function formatSlotTime(isoUtc: string, timeZone: string, locale: 'es' | 'en'): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: locale === 'en',
  }).format(new Date(isoUtc));
}

export function formatDateLabel(dateStr: string, locale: 'es' | 'en'): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function hasAppointmentConflict(params: {
  startsAtIso: string;
  endsAtIso: string;
  appointmentType: AppointmentType;
  existingAppointments: Appointment[];
  blockedDates: BlockedDate[];
  ignoreAppointmentId?: string;
}): boolean {
  const startMs = new Date(params.startsAtIso).getTime();
  const endMs = new Date(params.endsAtIso).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return true;
  }

  const bufferBeforeMs = Math.max(0, params.appointmentType.buffer_before_minutes) * 60_000;
  const bufferAfterMs = Math.max(0, params.appointmentType.buffer_after_minutes) * 60_000;
  const windowStart = startMs - bufferBeforeMs;
  const windowEnd = endMs + bufferAfterMs;

  // Check blocked dates
  for (const block of params.blockedDates) {
    const bStart = new Date(block.starts_at).getTime();
    const bEnd = new Date(block.ends_at).getTime();
    if (Number.isFinite(bStart) && Number.isFinite(bEnd) && intervalsOverlap(startMs, endMs, bStart, bEnd)) {
      return true;
    }
  }

  // Check scheduled appointments (anti-double-booking with buffers)
  for (const appt of params.existingAppointments) {
    if (appt.status !== 'scheduled') continue;
    if (params.ignoreAppointmentId && appt.id === params.ignoreAppointmentId) continue;
    const aStart = new Date(appt.starts_at).getTime();
    const aEnd = new Date(appt.ends_at).getTime();
    if (Number.isFinite(aStart) && Number.isFinite(aEnd) && intervalsOverlap(windowStart, windowEnd, aStart, aEnd)) {
      return true;
    }
  }

  return false;
}

export interface AvailableSlot {
  startsAtIso: string;
  endsAtIso: string;
  dateKeyInInviteeTz: string;
}

export function getEffectiveRulesForType(
  rules: AvailabilityRule[],
  appointmentTypeId: string,
): AvailabilityRule[] {
  const specific = rules.filter((r) => r.appointment_type_id === appointmentTypeId);
  if (specific.length > 0) return specific;
  return rules.filter((r) => r.appointment_type_id === null);
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeAvailableSlots(params: {
  appointmentType: AppointmentType;
  rules: AvailabilityRule[];
  blockedDates: BlockedDate[];
  existingAppointments: Appointment[];
  inviteeTimezone: string;
  nowMs?: number;
  slotStepMinutes?: number;
  ignoreAppointmentId?: string;
}): Record<string, AvailableSlot[]> {
  const { appointmentType, inviteeTimezone } = params;
  const nowMs = params.nowMs ?? Date.now();
  const duration = Math.max(10, appointmentType.duration_minutes);
  const step = Math.max(10, params.slotStepMinutes ?? Math.min(duration, 30));
  const minStartMs = nowMs + Math.max(0, appointmentType.min_notice_minutes) * 60_000;
  const daysAhead = Math.max(1, Math.min(90, appointmentType.max_days_ahead));

  const effectiveRules = getEffectiveRulesForType(params.rules, appointmentType.id).filter(
    (r) => r.is_active,
  );
  const byDay: Record<string, AvailableSlot[]> = {};

  if (effectiveRules.length === 0) return byDay;

  // Iterate across host dates covering max_days_ahead (+1 buffer for TZ skew)
  const seenKeys = new Set<string>();
  const hostTz = effectiveRules[0]?.timezone || 'America/Lima';

  for (let dayOffset = 0; dayOffset <= daysAhead + 1; dayOffset += 1) {
    const sampleTs = nowMs + dayOffset * 86_400_000;
    const hostDateKey = formatDateKeyInZone(sampleTs, hostTz);
    const weekday = getWeekdayInZone(hostDateKey, hostTz);
    const dayRules = effectiveRules.filter((r) => r.weekday === weekday);

    for (const rule of dayRules) {
      const startMin = parseMinutes(rule.start_time);
      const endMin = parseMinutes(rule.end_time);
      for (let cursor = startMin; cursor + duration <= endMin; cursor += step) {
        const startsMs = zonedDateTimeToUtcMs(
          hostDateKey,
          formatMinutes(cursor),
          rule.timezone || hostTz,
        );
        const endsMs = startsMs + duration * 60_000;

        if (startsMs < minStartMs) continue;
        if (startsMs > nowMs + daysAhead * 86_400_000) continue;

        const startsAtIso = new Date(startsMs).toISOString();
        const endsAtIso = new Date(endsMs).toISOString();
        if (seenKeys.has(startsAtIso)) continue;

        if (
          hasAppointmentConflict({
            startsAtIso,
            endsAtIso,
            appointmentType,
            existingAppointments: params.existingAppointments,
            blockedDates: params.blockedDates,
            ignoreAppointmentId: params.ignoreAppointmentId,
          })
        ) {
          continue;
        }

        seenKeys.add(startsAtIso);
        const inviteeDateKey = formatDateKeyInZone(startsMs, inviteeTimezone);
        if (!byDay[inviteeDateKey]) byDay[inviteeDateKey] = [];
        byDay[inviteeDateKey].push({
          startsAtIso,
          endsAtIso,
          dateKeyInInviteeTz: inviteeDateKey,
        });
      }
    }
  }

  for (const key of Object.keys(byDay)) {
    byDay[key].sort((a, b) => a.startsAtIso.localeCompare(b.startsAtIso));
  }

  return byDay;
}

export interface CalendarMetricsSummary {
  scheduled: number;
  completed: number;
  noShow: number;
  canceled: number;
  total: number;
}

export function computeCalendarMetrics(appointments: Appointment[]): CalendarMetricsSummary {
  let scheduled = 0;
  let completed = 0;
  let noShow = 0;
  let canceled = 0;
  for (const appt of appointments) {
    if (appt.status === 'scheduled') scheduled += 1;
    else if (appt.status === 'completed') completed += 1;
    else if (appt.status === 'no_show') noShow += 1;
    else if (appt.status === 'canceled') canceled += 1;
  }
  return {
    scheduled,
    completed,
    noShow,
    canceled,
    total: appointments.length,
  };
}
