'use client';

import type {
  Appointment,
  AppointmentType,
  AvailabilityRule,
  BlockedDate,
  Contact,
  JsonObject,
  TrackingEvent,
} from '@/types/database';
import {
  generateUniqueAppointmentSlug,
  hasAppointmentConflict,
} from '@/domain/calendar';
import { getContactQuota } from '@/domain/forms';
import { generateId, nowUtc } from '@/domain/ids';
import { dbGetAll } from '@/lib/db/indexeddb';
import { localRepositories } from '@/repositories/local';
import { ensureDatabaseSeeded } from '@/repositories/seed';
import {
  associateVisitorWithContact,
  ensureVisitorAndSession,
  trackEvent,
} from './tracking';

export async function listAllAppointmentTypesGlobal(): Promise<AppointmentType[]> {
  return dbGetAll('appointment_types');
}

export async function saveAppointmentType(
  input: AppointmentType,
): Promise<AppointmentType> {
  const all = await listAllAppointmentTypesGlobal();
  const safeSlug = generateUniqueAppointmentSlug(input.slug || input.name, all, input.id);
  const record: AppointmentType = {
    ...input,
    slug: safeSlug,
    updated_at: nowUtc(),
  };
  return localRepositories.appointmentTypes.upsert(record);
}

export async function createAppointmentType(params: {
  organizationId: string;
  userId: string;
  name: string;
  durationMinutes: number;
  timezone: string;
  locale: 'es' | 'en';
}): Promise<AppointmentType> {
  const all = await listAllAppointmentTypesGlobal();
  const ts = nowUtc();
  const slug = generateUniqueAppointmentSlug(params.name, all);

  const apptType: AppointmentType = {
    id: generateId(),
    organization_id: params.organizationId,
    name: params.name.trim(),
    slug,
    duration_minutes: Math.max(10, params.durationMinutes),
    buffer_before_minutes: 10,
    buffer_after_minutes: 10,
    min_notice_minutes: 120,
    max_days_ahead: 30,
    location_type: 'video',
    meeting_provider: 'none',
    pre_form_id: null,
    locale: params.locale,
    is_active: true,
    created_at: ts,
    updated_at: ts,
  };

  const saved = await localRepositories.appointmentTypes.upsert(apptType);

  // Default Mon-Fri 09:00-17:00 rules
  for (const weekday of [1, 2, 3, 4, 5]) {
    const rule: AvailabilityRule = {
      id: generateId(),
      organization_id: params.organizationId,
      user_id: params.userId,
      appointment_type_id: saved.id,
      weekday,
      start_time: '09:00',
      end_time: '17:00',
      timezone: params.timezone,
      is_active: true,
      created_at: ts,
      updated_at: ts,
    };
    await localRepositories.availabilityRules.upsert(rule);
  }

  return saved;
}

export async function duplicateAppointmentType(
  source: AppointmentType,
  userId: string,
  copySuffix: string,
): Promise<AppointmentType> {
  const all = await listAllAppointmentTypesGlobal();
  const ts = nowUtc();
  const newName = `${source.name} (${copySuffix})`;
  const clone: AppointmentType = {
    ...source,
    id: generateId(),
    name: newName,
    slug: generateUniqueAppointmentSlug(newName, all),
    created_at: ts,
    updated_at: ts,
  };
  const saved = await localRepositories.appointmentTypes.upsert(clone);

  const rules = await localRepositories.availabilityRules.listByOrganization(
    source.organization_id,
  );
  const matching = rules.filter((r) => r.appointment_type_id === source.id);
  for (const r of matching) {
    await localRepositories.availabilityRules.upsert({
      ...r,
      id: generateId(),
      user_id: userId,
      appointment_type_id: saved.id,
      created_at: ts,
      updated_at: ts,
    });
  }
  return saved;
}

export async function deleteAppointmentType(
  organizationId: string,
  appointmentTypeId: string,
): Promise<void> {
  const rules = await localRepositories.availabilityRules.listByOrganization(organizationId);
  for (const rule of rules) {
    if (rule.appointment_type_id === appointmentTypeId) {
      await localRepositories.availabilityRules.delete(organizationId, rule.id);
    }
  }
  await localRepositories.appointmentTypes.delete(organizationId, appointmentTypeId);
}

export async function saveWeeklyAvailability(params: {
  organizationId: string;
  userId: string;
  appointmentTypeId: string;
  timezone: string;
  days: Array<{ weekday: number; is_active: boolean; start_time: string; end_time: string }>;
}): Promise<AvailabilityRule[]> {
  const existing = await localRepositories.availabilityRules.listByOrganization(
    params.organizationId,
  );
  const byWeekday = new Map<number, AvailabilityRule>();
  for (const r of existing) {
    if (r.appointment_type_id === params.appointmentTypeId) {
      byWeekday.set(r.weekday, r);
    }
  }

  const ts = nowUtc();
  const saved: AvailabilityRule[] = [];
  for (const day of params.days) {
    const prev = byWeekday.get(day.weekday);
    const rule: AvailabilityRule = {
      id: prev?.id ?? generateId(),
      organization_id: params.organizationId,
      user_id: params.userId,
      appointment_type_id: params.appointmentTypeId,
      weekday: day.weekday,
      start_time: day.start_time,
      end_time: day.end_time,
      timezone: params.timezone,
      is_active: day.is_active,
      created_at: prev?.created_at ?? ts,
      updated_at: ts,
    };
    saved.push(await localRepositories.availabilityRules.upsert(rule));
  }
  return saved;
}

export async function addBlockedDate(params: {
  organizationId: string;
  userId: string;
  startsAtIso: string;
  endsAtIso: string;
  reason?: string;
}): Promise<BlockedDate> {
  const ts = nowUtc();
  const row: BlockedDate = {
    id: generateId(),
    organization_id: params.organizationId,
    user_id: params.userId,
    starts_at: params.startsAtIso,
    ends_at: params.endsAtIso,
    reason: params.reason?.trim() || null,
    created_at: ts,
    updated_at: ts,
  };
  return localRepositories.blockedDates.upsert(row);
}

export async function deleteBlockedDate(
  organizationId: string,
  blockedDateId: string,
): Promise<void> {
  await localRepositories.blockedDates.delete(organizationId, blockedDateId);
}

export async function recordCalendarViewedEvent(params: {
  organizationId: string;
  appointmentTypeId: string;
  funnelId?: string | null;
  pageId?: string | null;
}): Promise<TrackingEvent> {
  return trackEvent({
    organizationId: params.organizationId,
    eventName: 'calendar_viewed',
    funnelId: params.funnelId ?? null,
    pageId: params.pageId ?? null,
    elementId: params.appointmentTypeId,
    properties: { appointment_type_id: params.appointmentTypeId },
    source: 'client',
  });
}

export type BookAppointmentResult =
  | {
      ok: true;
      appointment: Appointment;
      contact: Contact | null;
      duplicate: boolean;
    }
  | {
      ok: false;
      reason: 'slot_conflict' | 'invalid_input';
    };

export async function bookAppointment(params: {
  appointmentType: AppointmentType;
  startsAtIso: string;
  endsAtIso: string;
  inviteeTimezone: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  funnelId?: string | null;
  pageId?: string | null;
  visitorId?: string | null;
  sessionId?: string | null;
  formSubmissionId?: string | null;
  idempotencyKey?: string;
}): Promise<BookAppointmentResult> {
  const { appointmentType } = params;
  const orgId = appointmentType.organization_id;
  const email = params.email.trim().toLowerCase();
  if (!params.firstName.trim() || !email.includes('@')) {
    return { ok: false, reason: 'invalid_input' };
  }

  const key = params.idempotencyKey ?? `appt:${appointmentType.id}:${params.startsAtIso}:${email}`;
  const [
    existingAppointments,
    blockedDates,
    orgContacts,
    memberships,
    subscriptions,
    plans,
    allEntitlements,
    pipelines,
    pipelineStages,
  ] = await Promise.all([
    localRepositories.appointments.listByOrganization(orgId),
    localRepositories.blockedDates.listByOrganization(orgId),
    localRepositories.contacts.listByOrganization(orgId),
    dbGetAll('organization_members'),
    localRepositories.subscriptions.listByOrganization(orgId),
    localRepositories.plans.listPlans(),
    localRepositories.plans.listAllEntitlements(),
    localRepositories.pipelines.listByOrganization(orgId),
    localRepositories.pipelineStages.listByOrganization(orgId),
  ]);

  const existingByKey = existingAppointments.find((a) => a.idempotency_key === key);
  if (existingByKey) {
    return { ok: true, appointment: existingByKey, contact: null, duplicate: true };
  }

  // Strict anti-double-booking check right before persistence
  if (
    hasAppointmentConflict({
      startsAtIso: params.startsAtIso,
      endsAtIso: params.endsAtIso,
      appointmentType,
      existingAppointments,
      blockedDates,
    })
  ) {
    return { ok: false, reason: 'slot_conflict' };
  }

  const hostMember = memberships.find((m) => m.organization_id === orgId && m.status === 'active');
  const hostUserId = hostMember?.user_id ?? orgId;
  const ts = nowUtc();

  const trackingCtx = await ensureVisitorAndSession(orgId);
  const resolvedVisitorId = params.visitorId ?? trackingCtx.visitorId;
  const resolvedSessionId = params.sessionId ?? trackingCtx.sessionId;

  const activeSub = subscriptions.find((s) => s.status === 'active');
  const activePlanId = activeSub?.plan_id ?? plans.find((p) => p.code === 'free')?.id ?? '';
  const orgEntitlements = allEntitlements.filter((e) => e.plan_id === activePlanId);

  const matchContact = orgContacts.find((c) => c.email?.trim().toLowerCase() === email);
  let contact: Contact;
  let isNewContact = false;

  if (matchContact) {
    contact = await localRepositories.contacts.upsert({
      ...matchContact,
      first_name: matchContact.first_name || params.firstName.trim(),
      last_name: matchContact.last_name || params.lastName.trim(),
      phone: params.phone?.trim() || matchContact.phone,
      status: matchContact.status === 'won' ? 'won' : 'appointment_scheduled',
      last_activity_at: ts,
      updated_at: ts,
    });
  } else {
    isNewContact = true;
    const quota = getContactQuota(orgContacts.length, orgEntitlements);
    const defaultPipeline = pipelines.find((p) => p.is_default) ?? pipelines[0] ?? null;
    const stageScheduled = defaultPipeline
      ? pipelineStages.find(
          (s) => s.pipeline_id === defaultPipeline.id && s.key === 'appointment_scheduled',
        ) ??
        pipelineStages
          .filter((s) => s.pipeline_id === defaultPipeline.id)
          .sort((a, b) => a.position - b.position)[0] ??
        null
      : null;

    contact = await localRepositories.contacts.upsert({
      id: generateId(),
      organization_id: orgId,
      first_name: params.firstName.trim(),
      last_name: params.lastName.trim(),
      email,
      phone: params.phone?.trim() || null,
      company: null,
      country: null,
      locale: appointmentType.locale,
      status: 'appointment_scheduled',
      pipeline_id: defaultPipeline?.id ?? null,
      stage_id: stageScheduled?.id ?? null,
      source: 'calendar',
      score: 0,
      assigned_to: hostUserId,
      visitor_id: resolvedVisitorId,
      custom_fields: {},
      marketing_consent: false,
      consent_at: null,
      last_activity_at: ts,
      is_locked_by_plan: quota.reached,
      archived_at: null,
      created_at: ts,
      updated_at: ts,
    });
  }

  const appointment = await localRepositories.appointments.upsert({
    id: generateId(),
    organization_id: orgId,
    appointment_type_id: appointmentType.id,
    contact_id: contact.id,
    host_user_id: hostUserId,
    starts_at: params.startsAtIso,
    ends_at: params.endsAtIso,
    invitee_timezone: params.inviteeTimezone,
    status: 'scheduled',
    cancel_reason: null,
    meeting_url: null,
    external_event_id: null,
    funnel_id: params.funnelId ?? null,
    page_id: params.pageId ?? null,
    visitor_id: resolvedVisitorId,
    session_id: resolvedSessionId,
    form_submission_id: params.formSubmissionId ?? null,
    idempotency_key: key,
    created_at: ts,
    updated_at: ts,
  });

  // Associate visitor with contact, backfill anonymous events, preserve first-touch & update last-touch
  await associateVisitorWithContact({
    organizationId: orgId,
    contactId: contact.id,
    visitorId: resolvedVisitorId,
    sessionId: resolvedSessionId,
  });

  await trackEvent({
    organizationId: orgId,
    eventName: 'appointment_booked',
    visitorId: resolvedVisitorId,
    sessionId: resolvedSessionId,
    contactId: contact.id,
    funnelId: params.funnelId ?? null,
    pageId: params.pageId ?? null,
    elementId: appointmentType.id,
    properties: {
      appointment_id: appointment.id,
      appointment_type_id: appointmentType.id,
      starts_at: appointment.starts_at,
    } as JsonObject,
    source: 'client',
    idempotencyKey: `${key}:booked`,
  });

  if (isNewContact) {
    await trackEvent({
      organizationId: orgId,
      eventName: 'contact_created',
      visitorId: resolvedVisitorId,
      sessionId: resolvedSessionId,
      contactId: contact.id,
      funnelId: params.funnelId ?? null,
      pageId: params.pageId ?? null,
      elementId: appointmentType.id,
      properties: { source: 'calendar', is_locked_by_plan: contact.is_locked_by_plan },
      source: 'client',
      idempotencyKey: `${key}:contact_created`,
    });
  }

  return { ok: true, appointment, contact, duplicate: false };
}

export async function updateAppointmentStatus(params: {
  appointment: Appointment;
  status: Appointment['status'];
  cancelReason?: string;
}): Promise<Appointment> {
  const ts = nowUtc();
  const updated = await localRepositories.appointments.upsert({
    ...params.appointment,
    status: params.status,
    cancel_reason:
      params.status === 'canceled' ? (params.cancelReason?.trim() || null) : params.appointment.cancel_reason,
    updated_at: ts,
  });

  if (params.status === 'completed' || params.status === 'canceled') {
    await trackEvent({
      organizationId: updated.organization_id,
      eventName: params.status === 'completed' ? 'appointment_attended' : 'appointment_cancelled',
      visitorId: updated.visitor_id,
      sessionId: updated.session_id,
      contactId: updated.contact_id,
      url: null,
      referrer: null,
      funnelId: updated.funnel_id,
      pageId: updated.page_id,
      elementId: updated.appointment_type_id,
      properties: {
        appointment_id: updated.id,
        reason: updated.cancel_reason,
      } as JsonObject,
      source: 'server',
      idempotencyKey: `appt_status:${updated.id}:${params.status}`,
      skipAutoSession: true,
    });
  }

  return updated;
}

export async function rescheduleAppointment(params: {
  appointment: Appointment;
  appointmentType: AppointmentType;
  startsAtIso: string;
  endsAtIso: string;
  inviteeTimezone: string;
}): Promise<{ ok: true; appointment: Appointment } | { ok: false; reason: 'slot_conflict' }> {
  const orgId = params.appointment.organization_id;
  const [existingAppointments, blockedDates] = await Promise.all([
    localRepositories.appointments.listByOrganization(orgId),
    localRepositories.blockedDates.listByOrganization(orgId),
  ]);

  if (
    hasAppointmentConflict({
      startsAtIso: params.startsAtIso,
      endsAtIso: params.endsAtIso,
      appointmentType: params.appointmentType,
      existingAppointments,
      blockedDates,
      ignoreAppointmentId: params.appointment.id,
    })
  ) {
    return { ok: false, reason: 'slot_conflict' };
  }

  const updated = await localRepositories.appointments.upsert({
    ...params.appointment,
    starts_at: params.startsAtIso,
    ends_at: params.endsAtIso,
    invitee_timezone: params.inviteeTimezone,
    status: 'scheduled',
    updated_at: nowUtc(),
  });
  return { ok: true, appointment: updated };
}

export interface ResolvedPublicBooking {
  status: 'ready' | 'inactive' | 'not_found';
  appointmentType?: AppointmentType;
  rules: AvailabilityRule[];
  blockedDates: BlockedDate[];
  appointments: Appointment[];
}

export async function resolvePublicBookingBySlug(slug: string): Promise<ResolvedPublicBooking> {
  await ensureDatabaseSeeded();
  const normalized = slug.trim().toLowerCase();
  if (!normalized) {
    return { status: 'not_found', rules: [], blockedDates: [], appointments: [] };
  }

  const allTypes = await listAllAppointmentTypesGlobal();
  const found = allTypes.find((t) => t.slug.trim().toLowerCase() === normalized);
  if (!found) {
    return { status: 'not_found', rules: [], blockedDates: [], appointments: [] };
  }

  const [rules, blockedDates, appointments] = await Promise.all([
    localRepositories.availabilityRules.listByOrganization(found.organization_id),
    localRepositories.blockedDates.listByOrganization(found.organization_id),
    localRepositories.appointments.listByOrganization(found.organization_id),
  ]);

  if (!found.is_active) {
    return { status: 'inactive', appointmentType: found, rules, blockedDates, appointments };
  }

  return { status: 'ready', appointmentType: found, rules, blockedDates, appointments };
}
