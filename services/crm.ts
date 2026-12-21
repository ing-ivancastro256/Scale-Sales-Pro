'use client';

import type {
  Activity,
  ActivityType,
  Appointment,
  Attribution,
  Contact,
  ContactEvent,
  ContactNote,
  ContactStatus,
  ContactTag,
  CustomFieldDefinition,
  FormSubmission,
  Funnel,
  FunnelPage,
  JsonObject,
  Opportunity,
  Pipeline,
  PipelineStage,
  PlanEntitlement,
  Sale,
  SalePayment,
  SavedView,
  Tag,
  TrackingEvent,
  TrackingSession,
  VirtualCard,
  Visitor,
} from '@/types/database';
import {
  DEFAULT_PIPELINE_STAGES,
  computeContactLockChanges,
  computeSaleFinancials,
  splitAmountIntoInstallments,
} from '@/domain/crm';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import { trackEvent } from './tracking';

export interface CrmDataset {
  contacts: Contact[];
  notes: ContactNote[];
  contactEvents: ContactEvent[];
  activities: Activity[];
  pipelines: Pipeline[];
  pipelineStages: PipelineStage[];
  opportunities: Opportunity[];
  sales: Sale[];
  salePayments: SalePayment[];
  tags: Tag[];
  contactTags: ContactTag[];
  customFieldDefinitions: CustomFieldDefinition[];
  savedViews: SavedView[];
  appointments: Appointment[];
  formSubmissions: FormSubmission[];
  attributions: Attribution[];
  trackingEvents: TrackingEvent[];
  sessions: TrackingSession[];
  visitors: Visitor[];
  funnels: Funnel[];
  funnelPages: FunnelPage[];
  virtualCards: VirtualCard[];
}

export async function loadCrmDataset(organizationId: string): Promise<CrmDataset> {
  const [
    contacts,
    notes,
    contactEvents,
    activities,
    pipelines,
    pipelineStages,
    opportunities,
    sales,
    salePayments,
    tags,
    contactTags,
    customFieldDefinitions,
    savedViews,
    appointments,
    formSubmissions,
    attributions,
    trackingEvents,
    sessions,
    visitors,
    funnels,
    funnelPages,
    virtualCards,
  ] = await Promise.all([
    localRepositories.contacts.listByOrganization(organizationId),
    localRepositories.contactNotes.listByOrganization(organizationId),
    localRepositories.contactEvents.listByOrganization(organizationId),
    localRepositories.activities.listByOrganization(organizationId),
    localRepositories.pipelines.listByOrganization(organizationId),
    localRepositories.pipelineStages.listByOrganization(organizationId),
    localRepositories.opportunities.listByOrganization(organizationId),
    localRepositories.sales.listByOrganization(organizationId),
    localRepositories.salePayments.listByOrganization(organizationId),
    localRepositories.tags.listByOrganization(organizationId),
    localRepositories.contactTags.listByOrganization(organizationId),
    localRepositories.customFieldDefinitions.listByOrganization(organizationId),
    localRepositories.savedViews.listByOrganization(organizationId),
    localRepositories.appointments.listByOrganization(organizationId),
    localRepositories.formSubmissions.listByOrganization(organizationId),
    localRepositories.attribution.listByOrganization(organizationId),
    localRepositories.trackingEvents.listByOrganization(organizationId),
    localRepositories.sessions.listByOrganization(organizationId),
    localRepositories.visitors.listByOrganization(organizationId),
    localRepositories.funnels.listByOrganization(organizationId),
    localRepositories.funnelPages.listByOrganization(organizationId),
    localRepositories.virtualCards.listByOrganization(organizationId),
  ]);

  return {
    contacts: [...contacts].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    notes: [...notes].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    contactEvents: [...contactEvents].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    activities: [...activities].sort((a, b) => (a.due_at ?? a.created_at).localeCompare(b.due_at ?? b.created_at)),
    pipelines: [...pipelines].sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name)),
    pipelineStages: [...pipelineStages].sort((a, b) => a.position - b.position),
    opportunities: [...opportunities].sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    sales: [...sales].sort((a, b) => b.sold_at.localeCompare(a.sold_at)),
    salePayments: [...salePayments].sort((a, b) => a.installment_number - b.installment_number),
    tags: [...tags].sort((a, b) => a.name.localeCompare(b.name)),
    contactTags,
    customFieldDefinitions: [...customFieldDefinitions].sort((a, b) => a.position - b.position),
    savedViews: [...savedViews].sort((a, b) => a.name.localeCompare(b.name)),
    appointments,
    formSubmissions,
    attributions,
    trackingEvents,
    sessions,
    visitors,
    funnels,
    funnelPages,
    virtualCards,
  };
}

async function logContactEvent(params: {
  organizationId: string;
  contactId: string;
  eventType: string;
  payload?: JsonObject;
  trackingEventId?: string | null;
}): Promise<ContactEvent> {
  const ts = nowUtc();
  return localRepositories.contactEvents.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    contact_id: params.contactId,
    event_type: params.eventType,
    occurred_at: ts,
    payload: params.payload ?? {},
    tracking_event_id: params.trackingEventId ?? null,
    created_at: ts,
    updated_at: ts,
  });
}

export async function reconcileOrgContactLocks(
  organizationId: string,
  entitlements: PlanEntitlement[],
): Promise<number> {
  const contacts = await localRepositories.contacts.listByOrganization(organizationId);
  const changes = computeContactLockChanges(contacts, entitlements);
  if (changes.length === 0) return 0;
  const ts = nowUtc();
  await Promise.all(
    changes.map(({ contact, shouldBeLocked }) =>
      localRepositories.contacts.upsert({
        ...contact,
        is_locked_by_plan: shouldBeLocked,
        updated_at: ts,
      }),
    ),
  );
  return changes.length;
}

export async function createContactManual(params: {
  organizationId: string;
  locale: 'es' | 'en';
  entitlements: PlanEntitlement[];
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  company?: string;
  country?: string;
  status?: ContactStatus;
  source?: string;
  score?: number;
  assignedTo?: string | null;
}): Promise<{ ok: true; contact: Contact } | { ok: false; reason: 'duplicate_email' }> {
  const { organizationId } = params;
  const cleanEmail = params.email?.trim().toLowerCase() || null;
  const [contacts, pipelines, stages] = await Promise.all([
    localRepositories.contacts.listByOrganization(organizationId),
    localRepositories.pipelines.listByOrganization(organizationId),
    localRepositories.pipelineStages.listByOrganization(organizationId),
  ]);

  if (cleanEmail && contacts.some((c) => c.email?.trim().toLowerCase() === cleanEmail)) {
    return { ok: false, reason: 'duplicate_email' };
  }

  const limitEval = evaluateNumericLimit(entitlementsOrEmpty(params.entitlements), 'max_contacts', contacts.length);
  const defaultPipeline = pipelines.find((p) => p.is_default) ?? pipelines[0] ?? null;
  const status = params.status ?? 'new';
  const stage = defaultPipeline
    ? stages.find((s) => s.pipeline_id === defaultPipeline.id && s.key === status) ??
      stages.filter((s) => s.pipeline_id === defaultPipeline.id).sort((a, b) => a.position - b.position)[0] ??
      null
    : null;

  const ts = nowUtc();
  const contact = await localRepositories.contacts.upsert({
    id: generateId(),
    organization_id: organizationId,
    first_name: params.firstName.trim(),
    last_name: params.lastName.trim(),
    email: cleanEmail,
    phone: params.phone?.trim() || null,
    company: params.company?.trim() || null,
    country: params.country?.trim() || null,
    locale: params.locale,
    status,
    pipeline_id: defaultPipeline?.id ?? null,
    stage_id: stage?.id ?? null,
    source: params.source?.trim() || 'manual',
    score: Number.isFinite(params.score) ? Number(params.score) : 0,
    assigned_to: params.assignedTo ?? null,
    visitor_id: null,
    custom_fields: {},
    marketing_consent: false,
    consent_at: null,
    last_activity_at: ts,
    is_locked_by_plan: !limitEval.canAddMore,
    archived_at: null,
    created_at: ts,
    updated_at: ts,
  });

  const trEvent = await trackEvent({
    organizationId,
    eventName: 'contact_created',
    contactId: contact.id,
    properties: { source: contact.source, is_locked_by_plan: contact.is_locked_by_plan },
    source: 'server',
    skipAutoSession: true,
    url: null,
    referrer: null,
  });

  await logContactEvent({
    organizationId,
    contactId: contact.id,
    eventType: 'contact_created',
    payload: { source: contact.source },
    trackingEventId: trEvent.id,
  });

  return { ok: true, contact };
}

function entitlementsOrEmpty(list: PlanEntitlement[] | undefined): PlanEntitlement[] {
  return Array.isArray(list) ? list : [];
}

export async function updateContact(
  contact: Contact,
  patch: Partial<
    Pick<
      Contact,
      | 'first_name'
      | 'last_name'
      | 'email'
      | 'phone'
      | 'company'
      | 'country'
      | 'status'
      | 'score'
      | 'custom_fields'
      | 'pipeline_id'
      | 'stage_id'
      | 'marketing_consent'
    >
  >,
): Promise<Contact> {
  const ts = nowUtc();
  const nextEmail =
    patch.email !== undefined ? patch.email?.trim().toLowerCase() || null : contact.email;
  return localRepositories.contacts.upsert({
    ...contact,
    ...patch,
    email: nextEmail,
    consent_at:
      patch.marketing_consent === true && !contact.consent_at ? ts : contact.consent_at,
    last_activity_at: ts,
    updated_at: ts,
  });
}

export async function archiveContact(contact: Contact): Promise<Contact> {
  const ts = nowUtc();
  return localRepositories.contacts.upsert({
    ...contact,
    archived_at: ts,
    updated_at: ts,
  });
}

export async function restoreContact(contact: Contact): Promise<Contact> {
  const ts = nowUtc();
  return localRepositories.contacts.upsert({
    ...contact,
    archived_at: null,
    updated_at: ts,
  });
}

export async function deleteContactPermanently(
  organizationId: string,
  contactId: string,
  entitlements: PlanEntitlement[],
): Promise<void> {
  const [notes, events, activities, cTags] = await Promise.all([
    localRepositories.contactNotes.listByOrganization(organizationId),
    localRepositories.contactEvents.listByOrganization(organizationId),
    localRepositories.activities.listByOrganization(organizationId),
    localRepositories.contactTags.listByOrganization(organizationId),
  ]);

  await Promise.all([
    localRepositories.contacts.delete(organizationId, contactId),
    ...notes.filter((n) => n.contact_id === contactId).map((n) => localRepositories.contactNotes.delete(organizationId, n.id)),
    ...events.filter((e) => e.contact_id === contactId).map((e) => localRepositories.contactEvents.delete(organizationId, e.id)),
    ...activities.filter((a) => a.contact_id === contactId).map((a) => localRepositories.activities.delete(organizationId, a.id)),
    ...cTags.filter((ct) => ct.contact_id === contactId).map((ct) => localRepositories.contactTags.delete(organizationId, ct.id)),
  ]);

  // Unlock oldest waiting contact if deleting freed a slot under max_contacts
  await reconcileOrgContactLocks(organizationId, entitlements);
}

export async function addContactNote(params: {
  organizationId: string;
  contactId: string;
  authorUserId: string;
  body: string;
}): Promise<ContactNote> {
  const ts = nowUtc();
  const note = await localRepositories.contactNotes.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    contact_id: params.contactId,
    author_user_id: params.authorUserId,
    body: params.body.trim(),
    created_at: ts,
    updated_at: ts,
  });
  await logContactEvent({
    organizationId: params.organizationId,
    contactId: params.contactId,
    eventType: 'note_added',
    payload: { preview: note.body.slice(0, 120) },
  });
  const contact = await localRepositories.contacts.getById(params.organizationId, params.contactId);
  if (contact) {
    await localRepositories.contacts.upsert({ ...contact, last_activity_at: ts, updated_at: ts });
  }
  return note;
}

export async function deleteContactNote(organizationId: string, noteId: string): Promise<void> {
  return localRepositories.contactNotes.delete(organizationId, noteId);
}

export async function createActivity(params: {
  organizationId: string;
  contactId: string;
  opportunityId?: string | null;
  activityType: ActivityType;
  title: string;
  description?: string;
  dueAt?: string | null;
  assignedTo?: string | null;
}): Promise<Activity> {
  const ts = nowUtc();
  const activity = await localRepositories.activities.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    contact_id: params.contactId,
    opportunity_id: params.opportunityId ?? null,
    activity_type: params.activityType,
    title: params.title.trim(),
    description: params.description?.trim() || null,
    due_at: params.dueAt || null,
    completed_at: null,
    assigned_to: params.assignedTo ?? null,
    created_at: ts,
    updated_at: ts,
  });

  const trEvent = await trackEvent({
    organizationId: params.organizationId,
    eventName: 'activity_logged',
    contactId: params.contactId,
    properties: { activity_type: activity.activity_type, title: activity.title },
    source: 'server',
    skipAutoSession: true,
    url: null,
    referrer: null,
  });

  await logContactEvent({
    organizationId: params.organizationId,
    contactId: params.contactId,
    eventType: 'activity_logged',
    payload: { activity_type: activity.activity_type, title: activity.title },
    trackingEventId: trEvent.id,
  });

  return activity;
}

export async function toggleActivityCompleted(activity: Activity): Promise<Activity> {
  const ts = nowUtc();
  return localRepositories.activities.upsert({
    ...activity,
    completed_at: activity.completed_at ? null : ts,
    updated_at: ts,
  });
}

export async function deleteActivity(organizationId: string, activityId: string): Promise<void> {
  return localRepositories.activities.delete(organizationId, activityId);
}

export async function createTag(
  organizationId: string,
  name: string,
  color: string,
): Promise<Tag> {
  const ts = nowUtc();
  return localRepositories.tags.upsert({
    id: generateId(),
    organization_id: organizationId,
    name: name.trim(),
    color,
    created_at: ts,
    updated_at: ts,
  });
}

export async function deleteTag(organizationId: string, tagId: string): Promise<void> {
  const links = await localRepositories.contactTags.listByOrganization(organizationId);
  await Promise.all([
    localRepositories.tags.delete(organizationId, tagId),
    ...links.filter((l) => l.tag_id === tagId).map((l) => localRepositories.contactTags.delete(organizationId, l.id)),
  ]);
}

export async function toggleContactTag(
  organizationId: string,
  contactId: string,
  tagId: string,
): Promise<boolean> {
  const links = await localRepositories.contactTags.listByOrganization(organizationId);
  const existing = links.find((l) => l.contact_id === contactId && l.tag_id === tagId);
  if (existing) {
    await localRepositories.contactTags.delete(organizationId, existing.id);
    return false;
  }
  const ts = nowUtc();
  await localRepositories.contactTags.upsert({
    id: generateId(),
    organization_id: organizationId,
    contact_id: contactId,
    tag_id: tagId,
    created_at: ts,
    updated_at: ts,
  });
  return true;
}

export async function createPipelineWithDefaultStages(
  organizationId: string,
  name: string,
  stageNames: Record<string, string>,
): Promise<{ pipeline: Pipeline; stages: PipelineStage[] }> {
  const ts = nowUtc();
  const pipeline = await localRepositories.pipelines.upsert({
    id: generateId(),
    organization_id: organizationId,
    name: name.trim(),
    is_default: false,
    created_at: ts,
    updated_at: ts,
  });

  const stages = await Promise.all(
    DEFAULT_PIPELINE_STAGES.map((st, idx) =>
      localRepositories.pipelineStages.upsert({
        id: generateId(),
        organization_id: organizationId,
        pipeline_id: pipeline.id,
        name: stageNames[st.key] ?? st.key,
        key: st.key,
        position: idx,
        color: st.color,
        is_won: st.is_won,
        is_lost: st.is_lost,
        created_at: ts,
        updated_at: ts,
      }),
    ),
  );

  return { pipeline, stages };
}

export async function createOpportunity(params: {
  organizationId: string;
  contactId: string;
  name: string;
  productName?: string;
  expectedAmountCents: number;
  currency: string;
  pipelineId: string | null;
  stageId: string | null;
  assignedTo?: string | null;
  appointmentId?: string | null;
}): Promise<Opportunity> {
  const ts = nowUtc();
  const opp = await localRepositories.opportunities.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    contact_id: params.contactId,
    name: params.name.trim(),
    pipeline_id: params.pipelineId,
    stage_id: params.stageId,
    product_name: params.productName?.trim() || params.name.trim(),
    expected_amount_cents: Math.max(0, Math.round(params.expectedAmountCents)),
    currency: (params.currency || 'USD').toUpperCase(),
    status: 'open',
    lost_reason: null,
    closed_at: null,
    assigned_to: params.assignedTo ?? null,
    appointment_id: params.appointmentId ?? null,
    custom_fields: {},
    created_at: ts,
    updated_at: ts,
  });

  const trEvent = await trackEvent({
    organizationId: params.organizationId,
    eventName: 'opportunity_created',
    contactId: params.contactId,
    properties: {
      opportunity_id: opp.id,
      amount_cents: opp.expected_amount_cents,
      currency: opp.currency,
    },
    source: 'server',
    skipAutoSession: true,
    url: null,
    referrer: null,
  });

  await logContactEvent({
    organizationId: params.organizationId,
    contactId: params.contactId,
    eventType: 'opportunity_created',
    payload: {
      name: opp.name,
      amount_cents: opp.expected_amount_cents,
      currency: opp.currency,
    },
    trackingEventId: trEvent.id,
  });

  return opp;
}

/**
 * Marks an opportunity as WON and creates AT MOST ONE linked Sale (Anexo A §10 rule).
 */
export async function winOpportunity(params: {
  opportunity: Opportunity;
  wonStageId?: string | null;
  installmentsCount?: number;
  firstDueDate?: string;
}): Promise<{ opportunity: Opportunity; sale: Sale; payments: SalePayment[] }> {
  const { opportunity } = params;
  const orgId = opportunity.organization_id;
  const ts = nowUtc();

  const updatedOpp = await localRepositories.opportunities.upsert({
    ...opportunity,
    status: 'won',
    stage_id: params.wonStageId ?? opportunity.stage_id,
    closed_at: opportunity.closed_at ?? ts,
    updated_at: ts,
  });

  // Update contact status to won
  const contact = await localRepositories.contacts.getById(orgId, opportunity.contact_id);
  if (contact && contact.status !== 'won') {
    await localRepositories.contacts.upsert({
      ...contact,
      status: 'won',
      stage_id: params.wonStageId ?? contact.stage_id,
      last_activity_at: ts,
      updated_at: ts,
    });
  }

  // Enforce 1-to-1 rule: a won opportunity produces ONLY ONE sale
  const existingSales = await localRepositories.sales.listByOrganization(orgId);
  const existingSale = existingSales.find((s) => s.opportunity_id === opportunity.id);
  if (existingSale) {
    const existingPayments = await localRepositories.salePayments.listByOrganization(orgId);
    return {
      opportunity: updatedOpp,
      sale: existingSale,
      payments: existingPayments.filter((p) => p.sale_id === existingSale.id),
    };
  }

  const sale = await localRepositories.sales.upsert({
    id: generateId(),
    organization_id: orgId,
    contact_id: opportunity.contact_id,
    opportunity_id: opportunity.id,
    product_name: opportunity.product_name || opportunity.name,
    total_amount_cents: opportunity.expected_amount_cents,
    currency: opportunity.currency,
    status: 'open',
    sold_at: ts,
    created_at: ts,
    updated_at: ts,
  });

  const payments = await createInstallmentsForSale({
    organizationId: orgId,
    sale,
    installmentsCount: params.installmentsCount ?? 1,
    firstDueDate: params.firstDueDate ?? ts.slice(0, 10),
    method: 'transferencia',
  });

  const trEvent = await trackEvent({
    organizationId: orgId,
    eventName: 'sale_won',
    contactId: opportunity.contact_id,
    properties: {
      opportunity_id: opportunity.id,
      sale_id: sale.id,
      total_amount_cents: sale.total_amount_cents,
      currency: sale.currency,
    },
    source: 'server',
    skipAutoSession: true,
    url: null,
    referrer: null,
  });

  await logContactEvent({
    organizationId: orgId,
    contactId: opportunity.contact_id,
    eventType: 'sale_won',
    payload: {
      product_name: sale.product_name,
      total_amount_cents: sale.total_amount_cents,
      currency: sale.currency,
    },
    trackingEventId: trEvent.id,
  });

  return { opportunity: updatedOpp, sale, payments };
}

export async function loseOpportunity(
  opportunity: Opportunity,
  lostStageId?: string | null,
  lostReason?: string,
): Promise<Opportunity> {
  const ts = nowUtc();
  return localRepositories.opportunities.upsert({
    ...opportunity,
    status: 'lost',
    stage_id: lostStageId ?? opportunity.stage_id,
    lost_reason: lostReason?.trim() || null,
    closed_at: ts,
    updated_at: ts,
  });
}

export async function moveOpportunityToStage(params: {
  opportunity: Opportunity;
  targetStage: PipelineStage;
}): Promise<Opportunity> {
  if (params.targetStage.is_won) {
    const res = await winOpportunity({
      opportunity: params.opportunity,
      wonStageId: params.targetStage.id,
    });
    return res.opportunity;
  }
  if (params.targetStage.is_lost) {
    return loseOpportunity(params.opportunity, params.targetStage.id);
  }
  const ts = nowUtc();
  return localRepositories.opportunities.upsert({
    ...params.opportunity,
    pipeline_id: params.targetStage.pipeline_id,
    stage_id: params.targetStage.id,
    status: 'open',
    closed_at: null,
    updated_at: ts,
  });
}

async function createInstallmentsForSale(params: {
  organizationId: string;
  sale: Sale;
  installmentsCount: number;
  firstDueDate: string;
  method: string;
}): Promise<SalePayment[]> {
  const chunks = splitAmountIntoInstallments(
    params.sale.total_amount_cents,
    params.installmentsCount,
  );
  const ts = nowUtc();
  const baseDate = new Date(`${params.firstDueDate.slice(0, 10)}T12:00:00Z`);

  const created: SalePayment[] = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const due = new Date(baseDate.getTime());
    due.setUTCMonth(due.getUTCMonth() + i);
    const payment = await localRepositories.salePayments.upsert({
      id: generateId(),
      organization_id: params.organizationId,
      sale_id: params.sale.id,
      installment_number: i + 1,
      amount_cents: chunks[i],
      currency: params.sale.currency,
      method: params.method,
      due_date: due.toISOString().slice(0, 10),
      paid_at: null,
      status: 'scheduled',
      external_provider: null,
      external_payment_id: null,
      notes: chunks.length > 1 ? `${i + 1}/${chunks.length}` : null,
      created_at: ts,
      updated_at: ts,
    });
    created.push(payment);
  }
  return created;
}

export async function createDirectSale(params: {
  organizationId: string;
  contactId: string;
  productName: string;
  totalAmountCents: number;
  currency: string;
  installmentsCount: number;
  firstDueDate: string;
  method: string;
  markFirstPaid?: boolean;
}): Promise<{ sale: Sale; payments: SalePayment[] }> {
  const ts = nowUtc();
  const sale = await localRepositories.sales.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    contact_id: params.contactId,
    opportunity_id: null,
    product_name: params.productName.trim(),
    total_amount_cents: Math.max(0, Math.round(params.totalAmountCents)),
    currency: (params.currency || 'USD').toUpperCase(),
    status: 'open',
    sold_at: ts,
    created_at: ts,
    updated_at: ts,
  });

  const payments = await createInstallmentsForSale({
    organizationId: params.organizationId,
    sale,
    installmentsCount: params.installmentsCount,
    firstDueDate: params.firstDueDate,
    method: params.method,
  });

  const trEvent = await trackEvent({
    organizationId: params.organizationId,
    eventName: 'sale_won',
    contactId: params.contactId,
    properties: {
      sale_id: sale.id,
      direct: true,
      total_amount_cents: sale.total_amount_cents,
      currency: sale.currency,
    },
    source: 'server',
    skipAutoSession: true,
    url: null,
    referrer: null,
  });

  await logContactEvent({
    organizationId: params.organizationId,
    contactId: params.contactId,
    eventType: 'sale_won',
    payload: {
      product_name: sale.product_name,
      total_amount_cents: sale.total_amount_cents,
      currency: sale.currency,
    },
    trackingEventId: trEvent.id,
  });

  if (params.markFirstPaid && payments[0]) {
    const paidRes = await markPaymentPaid(sale, payments[0]);
    payments[0] = paidRes.payment;
    return { sale: paidRes.sale, payments };
  }

  return { sale, payments };
}

export async function cancelSale(sale: Sale): Promise<Sale> {
  const ts = nowUtc();
  return localRepositories.sales.upsert({
    ...sale,
    status: 'canceled',
    updated_at: ts,
  });
}

async function syncSaleStatus(sale: Sale): Promise<Sale> {
  const allPayments = await localRepositories.salePayments.listByOrganization(sale.organization_id);
  const fin = computeSaleFinancials(sale, allPayments);
  if (fin.derivedStatus === sale.status) return sale;
  return localRepositories.sales.upsert({
    ...sale,
    status: fin.derivedStatus,
    updated_at: nowUtc(),
  });
}

export async function addSalePayment(params: {
  sale: Sale;
  amountCents: number;
  method: string;
  dueDate: string;
  notes?: string;
}): Promise<{ payment: SalePayment; sale: Sale }> {
  const allPayments = await localRepositories.salePayments.listByOrganization(
    params.sale.organization_id,
  );
  const salePayments = allPayments.filter((p) => p.sale_id === params.sale.id);
  const nextNumber = salePayments.reduce((max, p) => Math.max(max, p.installment_number), 0) + 1;
  const ts = nowUtc();

  const payment = await localRepositories.salePayments.upsert({
    id: generateId(),
    organization_id: params.sale.organization_id,
    sale_id: params.sale.id,
    installment_number: nextNumber,
    amount_cents: Math.max(0, Math.round(params.amountCents)),
    currency: params.sale.currency,
    method: params.method,
    due_date: params.dueDate || ts.slice(0, 10),
    paid_at: null,
    status: 'scheduled',
    external_provider: null,
    external_payment_id: null,
    notes: params.notes?.trim() || null,
    created_at: ts,
    updated_at: ts,
  });

  const updatedSale = await syncSaleStatus(params.sale);
  return { payment, sale: updatedSale };
}

export async function markPaymentPaid(
  sale: Sale,
  payment: SalePayment,
): Promise<{ payment: SalePayment; sale: Sale }> {
  const ts = nowUtc();
  const updatedPayment = await localRepositories.salePayments.upsert({
    ...payment,
    status: 'paid',
    paid_at: ts,
    updated_at: ts,
  });

  const updatedSale = await syncSaleStatus(sale);

  const trEvent = await trackEvent({
    organizationId: sale.organization_id,
    eventName: 'payment_received',
    contactId: sale.contact_id,
    properties: {
      sale_id: sale.id,
      payment_id: payment.id,
      amount_cents: payment.amount_cents,
      currency: payment.currency,
    },
    source: 'server',
    skipAutoSession: true,
    url: null,
    referrer: null,
  });

  await logContactEvent({
    organizationId: sale.organization_id,
    contactId: sale.contact_id,
    eventType: 'payment_received',
    payload: {
      product_name: sale.product_name,
      amount_cents: payment.amount_cents,
      currency: payment.currency,
      installment_number: payment.installment_number,
    },
    trackingEventId: trEvent.id,
  });

  return { payment: updatedPayment, sale: updatedSale };
}

export async function voidSalePayment(
  sale: Sale,
  payment: SalePayment,
): Promise<{ payment: SalePayment; sale: Sale }> {
  const updatedPayment = await localRepositories.salePayments.upsert({
    ...payment,
    status: 'void',
    updated_at: nowUtc(),
  });
  const updatedSale = await syncSaleStatus(sale);
  return { payment: updatedPayment, sale: updatedSale };
}

export async function createCustomFieldDefinition(params: {
  organizationId: string;
  entityType: 'contact' | 'opportunity';
  label: string;
  fieldType: CustomFieldDefinition['field_type'];
  options?: string[];
}): Promise<CustomFieldDefinition> {
  const existing = await localRepositories.customFieldDefinitions.listByOrganization(
    params.organizationId,
  );
  const key = params.label
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || `field_${generateId().slice(0, 6)}`;

  const ts = nowUtc();
  return localRepositories.customFieldDefinitions.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    entity_type: params.entityType,
    key: `${key}_${existing.length + 1}`,
    label: params.label.trim(),
    field_type: params.fieldType,
    options: params.fieldType === 'select' ? { values: params.options ?? [] } : null,
    position: existing.length,
    is_active: true,
    created_at: ts,
    updated_at: ts,
  });
}

export async function deleteCustomFieldDefinition(
  organizationId: string,
  id: string,
): Promise<void> {
  return localRepositories.customFieldDefinitions.delete(organizationId, id);
}

export async function createSavedView(params: {
  organizationId: string;
  userId: string;
  entityType: 'contact' | 'opportunity';
  name: string;
  filters: JsonObject;
}): Promise<SavedView> {
  const ts = nowUtc();
  return localRepositories.savedViews.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    user_id: params.userId,
    entity_type: params.entityType,
    name: params.name.trim(),
    filters: params.filters,
    sort: {},
    is_shared: false,
    created_at: ts,
    updated_at: ts,
  });
}

export async function deleteSavedView(organizationId: string, id: string): Promise<void> {
  return localRepositories.savedViews.delete(organizationId, id);
}
