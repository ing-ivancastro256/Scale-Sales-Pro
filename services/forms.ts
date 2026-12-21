'use client';

import type {
  Contact,
  Form,
  FormSubmission,
  FormType,
  JsonObject,
  PlanEntitlement,
  TrackingEvent,
} from '@/types/database';
import {
  buildDefaultFormDefinition,
  canUseAdvancedForms,
  evaluateFormScore,
  extractContactPayloadFromAnswers,
  getContactQuota,
  getFormQuota,
  isFormTypeAdvanced,
  normalizeFormDefinition,
  normalizeOnSubmitConfig,
  normalizeScoringRules,
  type FormAnswers,
  type FormSubmitAction,
} from '@/domain/forms';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';
import {
  associateVisitorWithContact,
  ensureVisitorAndSession,
  getAttributionSnapshotForOrg,
  trackEvent,
} from './tracking';

export type CreateFormError =
  | { code: 'form_limit_reached'; used: number; limit: number | null }
  | { code: 'advanced_form_locked' };

export async function createFormRecord(params: {
  organizationId: string;
  name: string;
  formType: FormType;
  locale: 'es' | 'en';
  entitlements: PlanEntitlement[];
}): Promise<{ ok: true; form: Form } | { ok: false; error: CreateFormError }> {
  const existing = await localRepositories.forms.listByOrganization(params.organizationId);
  const quota = getFormQuota(existing.length, params.entitlements);
  if (quota.reached) {
    return {
      ok: false,
      error: { code: 'form_limit_reached', used: quota.used, limit: quota.limit },
    };
  }
  if (isFormTypeAdvanced(params.formType) && !canUseAdvancedForms(params.entitlements)) {
    return { ok: false, error: { code: 'advanced_form_locked' } };
  }

  const ts = nowUtc();
  const isEs = params.locale === 'es';
  const definition = buildDefaultFormDefinition(params.formType, params.locale);
  const defaultScoring =
    params.formType === 'multi_step'
      ? {
          enabled: true,
          rules: [
            { id: 'rule_1', field_id: 'f_revenue', operator: 'equals', value: '5k_15k', points: 60 },
            { id: 'rule_2', field_id: 'f_revenue', operator: 'equals', value: 'over_15k', points: 90 },
          ],
        }
      : { enabled: false, rules: [] };

  const form: Form = {
    id: generateId(),
    organization_id: params.organizationId,
    name: params.name.trim() || (isEs ? 'Nuevo formulario' : 'New form'),
    form_type: params.formType,
    status: 'draft',
    locale: params.locale,
    definition: definition as unknown as JsonObject,
    scoring_rules: defaultScoring as unknown as JsonObject,
    qualification_threshold: params.formType === 'multi_step' ? 60 : 0,
    on_submit: {
      qualified_action: {
        type: 'next_page',
        message: isEs
          ? '¡Excelente! Tu perfil califica. Te redirigimos al siguiente paso.'
          : 'Great fit! Your profile qualifies. Taking you to the next step.',
        redirect_url: '',
      },
      unqualified_action: {
        type: 'message',
        message: isEs
          ? 'Gracias por postular. Revisaremos tu información y nos pondremos en contacto contigo.'
          : 'Thank you for applying. We will review your information and reach out soon.',
        redirect_url: '',
      },
    } as unknown as JsonObject,
    schema_version: 1,
    created_at: ts,
    updated_at: ts,
  };

  const saved = await localRepositories.forms.upsert(form);
  return { ok: true, form: saved };
}

export async function saveFormRecord(form: Form): Promise<Form> {
  return localRepositories.forms.upsert({
    ...form,
    schema_version: 1,
    updated_at: nowUtc(),
  });
}

export async function setFormPublished(form: Form, publish: boolean): Promise<Form> {
  return saveFormRecord({
    ...form,
    status: publish ? 'published' : 'draft',
  });
}

export async function duplicateFormRecord(params: {
  form: Form;
  entitlements: PlanEntitlement[];
  copySuffix: string;
}): Promise<{ ok: true; form: Form } | { ok: false; error: CreateFormError }> {
  const existing = await localRepositories.forms.listByOrganization(params.form.organization_id);
  const quota = getFormQuota(existing.length, params.entitlements);
  if (quota.reached) {
    return {
      ok: false,
      error: { code: 'form_limit_reached', used: quota.used, limit: quota.limit },
    };
  }
  const ts = nowUtc();
  const cloned: Form = {
    ...params.form,
    id: generateId(),
    name: `${params.form.name} (${params.copySuffix})`,
    status: 'draft',
    definition: JSON.parse(JSON.stringify(params.form.definition)) as JsonObject,
    scoring_rules: JSON.parse(JSON.stringify(params.form.scoring_rules)) as JsonObject,
    on_submit: JSON.parse(JSON.stringify(params.form.on_submit)) as JsonObject,
    created_at: ts,
    updated_at: ts,
  };
  const saved = await localRepositories.forms.upsert(cloned);
  return { ok: true, form: saved };
}

export async function deleteFormRecord(organizationId: string, formId: string): Promise<void> {
  const submissions = await localRepositories.formSubmissions.listByOrganization(organizationId);
  for (const sub of submissions) {
    if (sub.form_id === formId) {
      await localRepositories.formSubmissions.delete(organizationId, sub.id);
    }
  }
  await localRepositories.forms.delete(organizationId, formId);
}

export async function recordFormStartedEvent(params: {
  organizationId: string;
  formId: string;
  funnelId?: string | null;
  pageId?: string | null;
}): Promise<TrackingEvent> {
  return trackEvent({
    organizationId: params.organizationId,
    eventName: 'form_started',
    funnelId: params.funnelId ?? null,
    pageId: params.pageId ?? null,
    elementId: params.formId,
    properties: { form_id: params.formId },
    source: 'client',
  });
}

export interface SubmitFormResult {
  submission: FormSubmission;
  contact: Contact | null;
  isNewContact: boolean;
  isLockedByPlan: boolean;
  score: number;
  isQualified: boolean;
  action: FormSubmitAction;
  duplicate: boolean;
}

export async function submitFormResponse(params: {
  organizationId: string;
  form: Form;
  answers: FormAnswers;
  funnelId?: string | null;
  pageId?: string | null;
  visitorId?: string | null;
  sessionId?: string | null;
  idempotencyKey?: string;
  attribution?: JsonObject;
}): Promise<SubmitFormResult> {
  const { organizationId, form, answers } = params;
  const def = normalizeFormDefinition(form.definition, form.form_type, form.locale);
  const scoring = normalizeScoringRules(form.scoring_rules);
  const onSubmit = normalizeOnSubmitConfig(form.on_submit, form.locale);
  const key = params.idempotencyKey ?? `form_submit:${form.id}:${generateId()}`;

  // Idempotency check
  const existingSubs = await localRepositories.formSubmissions.listByOrganization(organizationId);
  const existingSub = existingSubs.find((s) => s.idempotency_key === key);
  if (existingSub) {
    return {
      submission: existingSub,
      contact: null,
      isNewContact: false,
      isLockedByPlan: false,
      score: existingSub.score,
      isQualified: existingSub.is_qualified,
      action: existingSub.is_qualified ? onSubmit.qualified_action : onSubmit.unqualified_action,
      duplicate: true,
    };
  }

  const scoreRes = evaluateFormScore(scoring, answers, form.qualification_threshold);
  const action = scoreRes.isQualified ? onSubmit.qualified_action : onSubmit.unqualified_action;

  const payload = extractContactPayloadFromAnswers(def, answers);
  const ts = nowUtc();

  // Resolve real browser visitor/session & attribution snapshot (Block B9)
  const trackingCtx = await ensureVisitorAndSession(organizationId);
  const resolvedVisitorId = params.visitorId ?? trackingCtx.visitorId;
  const resolvedSessionId = params.sessionId ?? trackingCtx.sessionId;
  const autoSnapshot = await getAttributionSnapshotForOrg(organizationId);
  const attribution: JsonObject = {
    ...autoSnapshot,
    ...(params.attribution ?? {}),
  };

  // Resolve active plan entitlements for contact cap (including archived contacts per Anexo A §10)
  const [orgContacts, subscriptions, plans, allEntitlements, pipelines, pipelineStages] =
    await Promise.all([
      localRepositories.contacts.listByOrganization(organizationId),
      localRepositories.subscriptions.listByOrganization(organizationId),
      localRepositories.plans.listPlans(),
      localRepositories.plans.listAllEntitlements(),
      localRepositories.pipelines.listByOrganization(organizationId),
      localRepositories.pipelineStages.listByOrganization(organizationId),
    ]);

  const activeSub = subscriptions.find((s) => s.status === 'active');
  const activePlanId = activeSub?.plan_id ?? plans.find((p) => p.code === 'free')?.id ?? '';
  const orgEntitlements = allEntitlements.filter((e) => e.plan_id === activePlanId);

  const matchContact = payload.email
    ? orgContacts.find((c) => c.email?.trim().toLowerCase() === payload.email)
    : undefined;

  let contact: Contact;
  let isNewContact = false;
  let isLockedByPlan = false;

  if (matchContact) {
    const nextStatus =
      matchContact.status === 'won'
        ? 'won'
        : scoreRes.isQualified
          ? 'qualified'
          : matchContact.status;
    contact = await localRepositories.contacts.upsert({
      ...matchContact,
      first_name: matchContact.first_name || payload.first_name,
      last_name: matchContact.last_name || payload.last_name,
      phone: payload.phone ?? matchContact.phone,
      company: payload.company ?? matchContact.company,
      country: payload.country ?? matchContact.country,
      status: nextStatus,
      score: Math.max(matchContact.score, scoreRes.score),
      custom_fields: {
        ...(matchContact.custom_fields ?? {}),
        ...payload.custom_fields,
      } as JsonObject,
      marketing_consent: matchContact.marketing_consent || payload.marketing_consent,
      consent_at:
        payload.marketing_consent && !matchContact.consent_at ? ts : matchContact.consent_at,
      last_activity_at: ts,
      updated_at: ts,
    });
    isLockedByPlan = contact.is_locked_by_plan;
  } else {
    isNewContact = true;
    // Contact cap rule (Anexo A §10): archived contacts count toward the limit; new leads above cap are saved with is_locked_by_plan = true
    const contactQuota = getContactQuota(orgContacts.length, orgEntitlements);
    isLockedByPlan = contactQuota.reached;

    const defaultPipeline = pipelines.find((p) => p.is_default) ?? pipelines[0] ?? null;
    const firstStage = defaultPipeline
      ? pipelineStages
          .filter((s) => s.pipeline_id === defaultPipeline.id)
          .sort((a, b) => a.position - b.position)[0] ?? null
      : null;

    contact = await localRepositories.contacts.upsert({
      id: generateId(),
      organization_id: organizationId,
      first_name: payload.first_name,
      last_name: payload.last_name,
      email: payload.email,
      phone: payload.phone,
      company: payload.company,
      country: payload.country,
      locale: form.locale,
      status: scoreRes.isQualified ? 'qualified' : 'new',
      pipeline_id: defaultPipeline?.id ?? null,
      stage_id: firstStage?.id ?? null,
      source: 'form',
      score: scoreRes.score,
      assigned_to: null,
      visitor_id: resolvedVisitorId,
      custom_fields: payload.custom_fields as JsonObject,
      marketing_consent: payload.marketing_consent,
      consent_at: payload.marketing_consent ? ts : null,
      last_activity_at: ts,
      is_locked_by_plan: isLockedByPlan,
      archived_at: null,
      created_at: ts,
      updated_at: ts,
    });
  }

  const submission = await localRepositories.formSubmissions.upsert({
    id: generateId(),
    organization_id: organizationId,
    form_id: form.id,
    contact_id: contact.id,
    funnel_id: params.funnelId ?? null,
    page_id: params.pageId ?? null,
    visitor_id: resolvedVisitorId,
    session_id: resolvedSessionId,
    answers: answers as unknown as JsonObject,
    score: scoreRes.score,
    is_qualified: scoreRes.isQualified,
    attribution_snapshot: attribution,
    locale: form.locale,
    idempotency_key: key,
    submitted_at: ts,
    created_at: ts,
    updated_at: ts,
  });

  // Link visitor to contact, backfill anonymous events, preserve first-touch & update last-touch
  await associateVisitorWithContact({
    organizationId,
    contactId: contact.id,
    visitorId: resolvedVisitorId,
    sessionId: resolvedSessionId,
    attributionSnapshot: attribution,
  });

  // Record deduplicated tracking events from Annex A catalog via centralized service
  await trackEvent({
    organizationId,
    eventName: 'form_submitted',
    visitorId: resolvedVisitorId,
    sessionId: resolvedSessionId,
    contactId: contact.id,
    funnelId: params.funnelId ?? null,
    pageId: params.pageId ?? null,
    elementId: form.id,
    properties: { form_id: form.id, score: scoreRes.score },
    source: 'client',
    idempotencyKey: `${key}:submitted`,
  });

  if (scoring.enabled) {
    await trackEvent({
      organizationId,
      eventName: 'qualification_completed',
      visitorId: resolvedVisitorId,
      sessionId: resolvedSessionId,
      contactId: contact.id,
      funnelId: params.funnelId ?? null,
      pageId: params.pageId ?? null,
      elementId: form.id,
      properties: {
        form_id: form.id,
        score: scoreRes.score,
        is_qualified: scoreRes.isQualified,
        threshold: form.qualification_threshold,
      },
      source: 'client',
      idempotencyKey: `${key}:qualified`,
    });
  }

  if (isNewContact) {
    await trackEvent({
      organizationId,
      eventName: 'contact_created',
      visitorId: resolvedVisitorId,
      sessionId: resolvedSessionId,
      contactId: contact.id,
      funnelId: params.funnelId ?? null,
      pageId: params.pageId ?? null,
      elementId: form.id,
      properties: { source: 'form', form_id: form.id, is_locked_by_plan: isLockedByPlan },
      source: 'client',
      idempotencyKey: `${key}:contact_created`,
    });
  }

  return {
    submission,
    contact,
    isNewContact,
    isLockedByPlan,
    score: scoreRes.score,
    isQualified: scoreRes.isQualified,
    action,
    duplicate: false,
  };
}
