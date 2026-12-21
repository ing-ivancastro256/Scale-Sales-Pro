import type {
  Contact,
  Form,
  FormSubmission,
  FormType,
  PlanEntitlement,
} from '@/types/database';
import { evaluateNumericLimit, hasFeatureEntitlement } from '@/domain/entitlements';
import { generateId } from '@/domain/ids';
import { sanitizeExternalUrl } from '@/domain/builder/schema';

export type FormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'textarea'
  | 'number'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'country'
  | 'url'
  | 'consent';

export const FORM_FIELD_TYPES: readonly FormFieldType[] = [
  'text',
  'email',
  'phone',
  'textarea',
  'number',
  'select',
  'radio',
  'checkbox',
  'date',
  'country',
  'url',
  'consent',
] as const;

export const FORM_TYPES: readonly FormType[] = [
  'basic',
  'inline',
  'two_step',
  'multi_step',
] as const;

export type FormContactMapping =
  | 'full_name'
  | 'first_name'
  | 'last_name'
  | 'email'
  | 'phone'
  | 'company'
  | 'country'
  | 'marketing_consent'
  | 'custom';

export const FORM_CONTACT_MAPPINGS: readonly FormContactMapping[] = [
  'custom',
  'full_name',
  'first_name',
  'last_name',
  'email',
  'phone',
  'company',
  'country',
  'marketing_consent',
] as const;

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'greater_than'
  | 'less_than'
  | 'is_empty'
  | 'is_not_empty';

export const CONDITION_OPERATORS: readonly ConditionOperator[] = [
  'equals',
  'not_equals',
  'contains',
  'greater_than',
  'less_than',
  'is_empty',
  'is_not_empty',
] as const;

export interface FormFieldOption {
  value: string;
  label: string;
}

export interface FormCondition {
  field_id: string;
  operator: ConditionOperator;
  value: string;
}

export interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  placeholder?: string;
  help_text?: string;
  required: boolean;
  options?: FormFieldOption[];
  map_to?: FormContactMapping;
  min_length?: number;
  max_length?: number;
  min?: number;
  max?: number;
  condition?: FormCondition | null;
}

export interface FormStep {
  id: string;
  title?: string;
  description?: string;
  fields: FormField[];
}

export interface FormDefinition {
  schema_version: 1;
  submit_label?: string;
  next_label?: string;
  back_label?: string;
  show_progress?: boolean;
  steps: FormStep[];
}

export interface ScoringRule {
  id: string;
  field_id: string;
  operator: ConditionOperator;
  value: string;
  points: number;
}

export interface ScoringRulesConfig {
  enabled: boolean;
  rules: ScoringRule[];
}

export type FormActionType = 'next_page' | 'calendar' | 'message' | 'redirect';

export interface FormSubmitAction {
  type: FormActionType;
  message?: string;
  redirect_url?: string;
}

export interface FormOnSubmitConfig {
  qualified_action: FormSubmitAction;
  unqualified_action: FormSubmitAction;
}

export type FormAnswerValue = string | number | boolean | string[] | null | undefined;
export type FormAnswers = Record<string, FormAnswerValue>;

export function isFormTypeAdvanced(type: FormType): boolean {
  return type !== 'basic';
}

export function canUseAdvancedForms(entitlements: PlanEntitlement[]): boolean {
  return hasFeatureEntitlement(entitlements, 'advanced_forms');
}

export function getFormQuota(used: number, entitlements: PlanEntitlement[]) {
  const res = evaluateNumericLimit(entitlements, 'max_forms', used);
  return {
    used: res.used,
    limit: res.limit,
    unlimited: res.isUnlimited,
    reached: !res.canAddMore,
  };
}

export function getContactQuota(used: number, entitlements: PlanEntitlement[]) {
  const res = evaluateNumericLimit(entitlements, 'max_contacts', used);
  return {
    used: res.used,
    limit: res.limit,
    unlimited: res.isUnlimited,
    reached: !res.canAddMore,
  };
}

function asFieldType(raw: unknown): FormFieldType {
  if (typeof raw === 'string' && (FORM_FIELD_TYPES as readonly string[]).includes(raw)) {
    return raw as FormFieldType;
  }
  return 'text';
}

function asOperator(raw: unknown): ConditionOperator {
  if (typeof raw === 'string' && (CONDITION_OPERATORS as readonly string[]).includes(raw)) {
    return raw as ConditionOperator;
  }
  return 'equals';
}

function asMapping(raw: unknown, type: FormFieldType, id: string, label: string): FormContactMapping {
  if (typeof raw === 'string' && (FORM_CONTACT_MAPPINGS as readonly string[]).includes(raw)) {
    return raw as FormContactMapping;
  }
  const key = `${id} ${label}`.toLowerCase();
  if (type === 'email' || key.includes('email') || key.includes('correo')) return 'email';
  if (type === 'phone' || key.includes('phone') || key.includes('tel') || key.includes('whatsapp')) return 'phone';
  if (type === 'country' || key.includes('country') || key.includes('país') || key.includes('pais')) return 'country';
  if (type === 'consent' || key.includes('consent')) return 'marketing_consent';
  if (key.includes('company') || key.includes('empresa')) return 'company';
  if (key.includes('first_name') || key.includes('primer nombre')) return 'first_name';
  if (key.includes('last_name') || key.includes('apellido')) return 'last_name';
  if (key === 'name' || key.includes('f_name') || key.includes('nombre')) return 'full_name';
  return 'custom';
}

function normalizeOptions(raw: unknown, fieldId: string, locale: 'es' | 'en'): FormFieldOption[] | undefined {
  if (Array.isArray(raw)) {
    const mapped = raw
      .map((item) => {
        if (typeof item === 'string') {
          return { value: item, label: item };
        }
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const val = typeof obj.value === 'string' ? obj.value : '';
          const lbl = typeof obj.label === 'string' ? obj.label : val;
          if (!val && !lbl) return null;
          return { value: val || lbl, label: lbl || val };
        }
        return null;
      })
      .filter((x): x is FormFieldOption => x !== null);
    if (mapped.length > 0) return mapped;
  }

  // Provide clean defaults for seeded demo qualification field (`f_revenue`)
  if (fieldId === 'f_revenue') {
    return locale === 'en'
      ? [
          { value: 'under_5k', label: 'Under $5,000 / mo' },
          { value: '5k_15k', label: '$5,000 – $15,000 / mo' },
          { value: 'over_15k', label: 'Over $15,000 / mo' },
        ]
      : [
          { value: 'under_5k', label: 'Menos de $5,000 / mes' },
          { value: '5k_15k', label: '$5,000 – $15,000 / mes' },
          { value: 'over_15k', label: 'Más de $15,000 / mes' },
        ];
  }

  return undefined;
}

function normalizeField(raw: unknown, locale: 'es' | 'en'): FormField | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : generateId();
  const type = asFieldType(obj.type);
  const label = typeof obj.label === 'string' ? obj.label : '';
  const options =
    type === 'select' || type === 'radio' || type === 'checkbox'
      ? normalizeOptions(obj.options, id, locale) ?? [
          { value: 'opt_1', label: locale === 'en' ? 'Option 1' : 'Opción 1' },
          { value: 'opt_2', label: locale === 'en' ? 'Option 2' : 'Opción 2' },
        ]
      : undefined;

  let condition: FormCondition | null = null;
  if (obj.condition && typeof obj.condition === 'object') {
    const c = obj.condition as Record<string, unknown>;
    if (typeof c.field_id === 'string' && c.field_id.trim()) {
      condition = {
        field_id: c.field_id.trim(),
        operator: asOperator(c.operator),
        value: typeof c.value === 'string' ? c.value : String(c.value ?? ''),
      };
    }
  }

  return {
    id,
    type,
    label,
    placeholder: typeof obj.placeholder === 'string' ? obj.placeholder : undefined,
    help_text: typeof obj.help_text === 'string' ? obj.help_text : undefined,
    required: Boolean(obj.required),
    options,
    map_to: asMapping(obj.map_to, type, id, label),
    min_length: typeof obj.min_length === 'number' ? obj.min_length : undefined,
    max_length: typeof obj.max_length === 'number' ? obj.max_length : undefined,
    min: typeof obj.min === 'number' ? obj.min : undefined,
    max: typeof obj.max === 'number' ? obj.max : undefined,
    condition,
  };
}

export function normalizeFormDefinition(
  raw: unknown,
  formType: FormType,
  locale: 'es' | 'en',
): FormDefinition {
  const isEs = locale === 'es';
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  let steps: FormStep[] = [];
  if (Array.isArray(obj.steps) && obj.steps.length > 0) {
    steps = obj.steps.map((rawStep, idx) => {
      const s = rawStep && typeof rawStep === 'object' ? (rawStep as Record<string, unknown>) : {};
      const fields = Array.isArray(s.fields)
        ? s.fields
            .map((f) => normalizeField(f, locale))
            .filter((f): f is FormField => f !== null)
        : [];
      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `step_${idx + 1}`,
        title:
          typeof s.title === 'string' && s.title.trim()
            ? s.title
            : isEs
              ? `Paso ${idx + 1}`
              : `Step ${idx + 1}`,
        description: typeof s.description === 'string' ? s.description : undefined,
        fields,
      };
    });
  } else if (Array.isArray(obj.fields)) {
    const fields = obj.fields
      .map((f) => normalizeField(f, locale))
      .filter((f): f is FormField => f !== null);
    steps = [
      {
        id: 'step_1',
        title: isEs ? 'Datos principales' : 'Main details',
        fields,
      },
    ];
  }

  if (steps.length === 0) {
    steps = [
      {
        id: 'step_1',
        title: isEs ? 'Paso 1' : 'Step 1',
        fields: [
          {
            id: 'f_name',
            type: 'text',
            label: isEs ? 'Nombre completo' : 'Full name',
            required: true,
            map_to: 'full_name',
          },
          {
            id: 'f_email',
            type: 'email',
            label: isEs ? 'Correo electrónico' : 'Email address',
            required: true,
            map_to: 'email',
          },
        ],
      },
    ];
  }

  return {
    schema_version: 1,
    submit_label:
      typeof obj.submit_label === 'string' && obj.submit_label.trim()
        ? obj.submit_label
        : isEs
          ? 'Enviar respuesta'
          : 'Submit response',
    next_label:
      typeof obj.next_label === 'string' && obj.next_label.trim()
        ? obj.next_label
        : isEs
          ? 'Continuar'
          : 'Continue',
    back_label:
      typeof obj.back_label === 'string' && obj.back_label.trim()
        ? obj.back_label
        : isEs
          ? 'Atrás'
          : 'Back',
    show_progress:
      typeof obj.show_progress === 'boolean'
        ? obj.show_progress
        : formType === 'multi_step' || formType === 'two_step',
    steps,
  };
}

export function normalizeScoringRules(raw: unknown): ScoringRulesConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rules: ScoringRule[] = Array.isArray(obj.rules)
    ? obj.rules
        .map((r, idx) => {
          if (!r || typeof r !== 'object') return null;
          const item = r as Record<string, unknown>;
          const fieldId = typeof item.field_id === 'string' ? item.field_id.trim() : '';
          if (!fieldId) return null;
          return {
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : `rule_${idx + 1}`,
            field_id: fieldId,
            operator: asOperator(item.operator),
            value: typeof item.value === 'string' ? item.value : String(item.value ?? ''),
            points:
              typeof item.points === 'number' && Number.isFinite(item.points)
                ? Math.round(item.points)
                : 0,
          };
        })
        .filter((x): x is ScoringRule => x !== null)
    : [];

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : rules.length > 0,
    rules,
  };
}

function normalizeSubmitAction(
  raw: unknown,
  fallbackType: FormActionType,
  fallbackMessage: string,
): FormSubmitAction {
  if (typeof raw === 'string') {
    const validType: FormActionType =
      raw === 'next_page' || raw === 'calendar' || raw === 'message' || raw === 'redirect'
        ? raw
        : fallbackType;
    return {
      type: validType,
      message: fallbackMessage,
      redirect_url: '',
    };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const rawType = obj.type;
    const validType: FormActionType =
      rawType === 'next_page' ||
      rawType === 'calendar' ||
      rawType === 'message' ||
      rawType === 'redirect'
        ? rawType
        : fallbackType;
    return {
      type: validType,
      message:
        typeof obj.message === 'string' && obj.message.trim()
          ? obj.message
          : fallbackMessage,
      redirect_url: typeof obj.redirect_url === 'string' ? obj.redirect_url : '',
    };
  }
  return {
    type: fallbackType,
    message: fallbackMessage,
    redirect_url: '',
  };
}

export function normalizeOnSubmitConfig(raw: unknown, locale: 'es' | 'en'): FormOnSubmitConfig {
  const isEs = locale === 'es';
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const legacyMsg =
    typeof obj.message === 'string' && obj.message.trim() ? obj.message : undefined;

  return {
    qualified_action: normalizeSubmitAction(
      obj.qualified_action,
      'next_page',
      legacyMsg ??
        (isEs
          ? '¡Excelente! Tu perfil califica. Te redirigimos al siguiente paso.'
          : 'Great fit! Your profile qualifies. Taking you to the next step.'),
    ),
    unqualified_action: normalizeSubmitAction(
      obj.unqualified_action,
      'message',
      legacyMsg ??
        (isEs
          ? 'Gracias por postular. Revisaremos tu información y nos pondremos en contacto contigo.'
          : 'Thank you for applying. We will review your information and reach out soon.'),
    ),
  };
}

export function getAllFormFields(definition: FormDefinition): FormField[] {
  return definition.steps.flatMap((s) => s.fields);
}

export function evaluateOperator(
  actual: FormAnswerValue,
  operator: ConditionOperator,
  expected: string,
): boolean {
  const isEmpty =
    actual === null ||
    actual === undefined ||
    (typeof actual === 'string' && actual.trim() === '') ||
    (Array.isArray(actual) && actual.length === 0);

  if (operator === 'is_empty') return isEmpty;
  if (operator === 'is_not_empty') return !isEmpty;

  const exp = expected.trim().toLowerCase();

  if (Array.isArray(actual)) {
    const normalized = actual.map((item) => String(item).trim().toLowerCase());
    if (operator === 'equals') return normalized.includes(exp);
    if (operator === 'not_equals') return !normalized.includes(exp);
    if (operator === 'contains') return normalized.some((item) => item.includes(exp));
    return false;
  }

  const strActual =
    typeof actual === 'boolean' ? (actual ? 'true' : 'false') : String(actual ?? '').trim();
  const lowActual = strActual.toLowerCase();

  switch (operator) {
    case 'equals':
      return lowActual === exp;
    case 'not_equals':
      return lowActual !== exp;
    case 'contains':
      return lowActual.includes(exp);
    case 'greater_than': {
      const a = Number(strActual);
      const b = Number(expected);
      return Number.isFinite(a) && Number.isFinite(b) && a > b;
    }
    case 'less_than': {
      const a = Number(strActual);
      const b = Number(expected);
      return Number.isFinite(a) && Number.isFinite(b) && a < b;
    }
    default:
      return false;
  }
}

export function isFieldVisible(
  field: FormField,
  answers: FormAnswers,
  allowConditions = true,
): boolean {
  if (!allowConditions || !field.condition || !field.condition.field_id) return true;
  return evaluateOperator(
    answers[field.condition.field_id],
    field.condition.operator,
    field.condition.value,
  );
}

export interface ScoreEvaluationResult {
  score: number;
  isQualified: boolean;
  matchedRuleIds: string[];
}

export function evaluateFormScore(
  rulesConfig: ScoringRulesConfig,
  answers: FormAnswers,
  threshold: number,
): ScoreEvaluationResult {
  if (!rulesConfig.enabled || rulesConfig.rules.length === 0) {
    const safeThreshold = Math.max(0, threshold);
    return {
      score: 0,
      isQualified: safeThreshold <= 0,
      matchedRuleIds: [],
    };
  }

  let score = 0;
  const matchedRuleIds: string[] = [];
  for (const rule of rulesConfig.rules) {
    if (evaluateOperator(answers[rule.field_id], rule.operator, rule.value)) {
      score += rule.points;
      matchedRuleIds.push(rule.id);
    }
  }

  return {
    score,
    isQualified: score >= threshold,
    matchedRuleIds,
  };
}

export interface ValidationMessages {
  required: string;
  invalidEmail: string;
  invalidPhone: string;
  invalidUrl: string;
  invalidNumber: string;
  minLength: (n: number) => string;
  maxLength: (n: number) => string;
  minNumber: (n: number) => string;
  maxNumber: (n: number) => string;
}

export function validateStepFields(
  fields: FormField[],
  answers: FormAnswers,
  messages: ValidationMessages,
  allowConditions = true,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (!isFieldVisible(field, answers, allowConditions)) continue;
    const raw = answers[field.id];
    const isEmpty =
      raw === null ||
      raw === undefined ||
      raw === false ||
      (typeof raw === 'string' && raw.trim() === '') ||
      (Array.isArray(raw) && raw.length === 0);

    if (field.required && isEmpty) {
      errors[field.id] = messages.required;
      continue;
    }

    if (isEmpty) continue;

    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        errors[field.id] = messages.invalidEmail;
        continue;
      }
      if (field.type === 'phone' && trimmed.replace(/[^\d]/g, '').length < 6) {
        errors[field.id] = messages.invalidPhone;
        continue;
      }
      if (field.type === 'url' && !sanitizeExternalUrl(trimmed)) {
        errors[field.id] = messages.invalidUrl;
        continue;
      }
      if (field.min_length !== undefined && trimmed.length < field.min_length) {
        errors[field.id] = messages.minLength(field.min_length);
        continue;
      }
      if (field.max_length !== undefined && trimmed.length > field.max_length) {
        errors[field.id] = messages.maxLength(field.max_length);
        continue;
      }
    }

    if (field.type === 'number') {
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        errors[field.id] = messages.invalidNumber;
        continue;
      }
      if (field.min !== undefined && num < field.min) {
        errors[field.id] = messages.minNumber(field.min);
        continue;
      }
      if (field.max !== undefined && num > field.max) {
        errors[field.id] = messages.maxNumber(field.max);
        continue;
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface ExtractedContactPayload {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  country: string | null;
  marketing_consent: boolean;
  custom_fields: Record<string, string | number | boolean | string[]>;
}

export function extractContactPayloadFromAnswers(
  definition: FormDefinition,
  answers: FormAnswers,
): ExtractedContactPayload {
  let firstName = '';
  let lastName = '';
  let email: string | null = null;
  let phone: string | null = null;
  let company: string | null = null;
  let country: string | null = null;
  let marketingConsent = false;
  const customFields: Record<string, string | number | boolean | string[]> = {};

  for (const field of getAllFormFields(definition)) {
    const val = answers[field.id];
    if (val === null || val === undefined || val === '') continue;
    const mapping = field.map_to ?? asMapping(undefined, field.type, field.id, field.label);
    const asStr = Array.isArray(val) ? val.join(', ') : String(val).trim();

    switch (mapping) {
      case 'full_name': {
        const parts = asStr.split(/\s+/).filter(Boolean);
        if (parts.length > 0 && !firstName) firstName = parts[0];
        if (parts.length > 1 && !lastName) lastName = parts.slice(1).join(' ');
        break;
      }
      case 'first_name':
        if (!firstName) firstName = asStr;
        break;
      case 'last_name':
        if (!lastName) lastName = asStr;
        break;
      case 'email':
        if (!email && asStr) email = asStr.toLowerCase();
        break;
      case 'phone':
        if (!phone && asStr) phone = asStr;
        break;
      case 'company':
        if (!company && asStr) company = asStr;
        break;
      case 'country':
        if (!country && asStr) country = asStr;
        break;
      case 'marketing_consent':
        marketingConsent = val === true || asStr.toLowerCase() === 'true';
        break;
      default:
        customFields[field.id] = val;
        break;
    }
  }

  if (!firstName && email) {
    firstName = email.split('@')[0] || 'Lead';
  }
  if (!firstName) {
    firstName = 'Lead';
  }

  return {
    first_name: firstName,
    last_name: lastName,
    email,
    phone,
    company,
    country,
    marketing_consent: marketingConsent,
    custom_fields: customFields,
  };
}

export interface FormMetricsSummary {
  total: number;
  qualified: number;
  unqualified: number;
  avgScore: number;
  qualificationRate: number;
}

export function computeFormMetrics(
  formId: string,
  submissions: FormSubmission[],
): FormMetricsSummary {
  const rows = submissions.filter((s) => s.form_id === formId);
  const total = rows.length;
  if (total === 0) {
    return { total: 0, qualified: 0, unqualified: 0, avgScore: 0, qualificationRate: 0 };
  }
  let qualified = 0;
  let scoreSum = 0;
  for (const row of rows) {
    if (row.is_qualified) qualified += 1;
    scoreSum += row.score;
  }
  return {
    total,
    qualified,
    unqualified: total - qualified,
    avgScore: Math.round(scoreSum / total),
    qualificationRate: Math.round((qualified / total) * 100),
  };
}

export function buildDefaultFormDefinition(
  formType: FormType,
  locale: 'es' | 'en',
): FormDefinition {
  const isEs = locale === 'es';
  if (formType === 'multi_step') {
    return {
      schema_version: 1,
      submit_label: isEs ? 'Enviar calificación' : 'Submit qualification',
      next_label: isEs ? 'Siguiente' : 'Next',
      back_label: isEs ? 'Atrás' : 'Back',
      show_progress: true,
      steps: [
        {
          id: 'step_1',
          title: isEs ? 'Tus datos' : 'Your details',
          fields: [
            {
              id: 'f_name',
              type: 'text',
              label: isEs ? 'Nombre completo' : 'Full name',
              required: true,
              map_to: 'full_name',
            },
            {
              id: 'f_email',
              type: 'email',
              label: isEs ? 'Correo electrónico' : 'Email address',
              required: true,
              map_to: 'email',
            },
          ],
        },
        {
          id: 'step_2',
          title: isEs ? 'Calificación' : 'Qualification',
          fields: [
            {
              id: 'f_revenue',
              type: 'select',
              label: isEs ? 'Facturación mensual actual' : 'Current monthly revenue',
              required: true,
              map_to: 'custom',
              options: isEs
                ? [
                    { value: 'under_5k', label: 'Menos de $5,000 / mes' },
                    { value: '5k_15k', label: '$5,000 – $15,000 / mes' },
                    { value: 'over_15k', label: 'Más de $15,000 / mes' },
                  ]
                : [
                    { value: 'under_5k', label: 'Under $5,000 / mo' },
                    { value: '5k_15k', label: '$5,000 – $15,000 / mo' },
                    { value: 'over_15k', label: 'Over $15,000 / mo' },
                  ],
            },
          ],
        },
      ],
    };
  }

  if (formType === 'two_step') {
    return {
      schema_version: 1,
      submit_label: isEs ? 'Finalizar registro' : 'Complete registration',
      next_label: isEs ? 'Continuar al paso 2' : 'Continue to step 2',
      back_label: isEs ? 'Atrás' : 'Back',
      show_progress: true,
      steps: [
        {
          id: 'step_1',
          title: isEs ? 'Paso 1: Contacto' : 'Step 1: Contact',
          fields: [
            {
              id: 'f_name',
              type: 'text',
              label: isEs ? 'Nombre completo' : 'Full name',
              required: true,
              map_to: 'full_name',
            },
            {
              id: 'f_email',
              type: 'email',
              label: isEs ? 'Correo electrónico' : 'Email address',
              required: true,
              map_to: 'email',
            },
          ],
        },
        {
          id: 'step_2',
          title: isEs ? 'Paso 2: Contexto' : 'Step 2: Context',
          fields: [
            {
              id: 'f_phone',
              type: 'phone',
              label: isEs ? 'Teléfono / WhatsApp' : 'Phone / WhatsApp',
              required: false,
              map_to: 'phone',
            },
            {
              id: 'f_company',
              type: 'text',
              label: isEs ? 'Empresa o proyecto' : 'Company or project',
              required: false,
              map_to: 'company',
            },
          ],
        },
      ],
    };
  }

  return {
    schema_version: 1,
    submit_label: isEs ? 'Enviar' : 'Submit',
    next_label: isEs ? 'Siguiente' : 'Next',
    back_label: isEs ? 'Atrás' : 'Back',
    show_progress: false,
    steps: [
      {
        id: 'step_1',
        title: isEs ? 'Datos principales' : 'Main details',
        fields: [
          {
            id: 'f_name',
            type: 'text',
            label: isEs ? 'Nombre completo' : 'Full name',
            required: true,
            map_to: 'full_name',
          },
          {
            id: 'f_email',
            type: 'email',
            label: isEs ? 'Correo electrónico' : 'Email address',
            required: true,
            map_to: 'email',
          },
          ...(formType === 'basic'
            ? [
                {
                  id: 'f_phone',
                  type: 'phone' as const,
                  label: isEs ? 'Teléfono (opcional)' : 'Phone (optional)',
                  required: false,
                  map_to: 'phone' as const,
                },
              ]
            : []),
        ],
      },
    ],
  };
}

function escapeCsvCell(value: unknown): string {
  const str = Array.isArray(value) ? value.join('; ') : String(value ?? '');
  // Neutralize CSV formula injection (Excel / Sheets)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSubmissionsCsv(
  form: Form,
  submissions: FormSubmission[],
  contactsById: Map<string, Contact>,
): string {
  const def = normalizeFormDefinition(form.definition, form.form_type, form.locale);
  const fields = getAllFormFields(def);
  const headers = [
    'submitted_at',
    'score',
    'is_qualified',
    'contact_email',
    'contact_locked_by_plan',
    ...fields.map((f) => f.label || f.id),
  ];

  const rows = submissions.map((sub) => {
    const contact = sub.contact_id ? contactsById.get(sub.contact_id) : undefined;
    const answers = (sub.answers ?? {}) as FormAnswers;
    return [
      sub.submitted_at,
      sub.score,
      sub.is_qualified ? 'true' : 'false',
      contact?.is_locked_by_plan ? '[LOCKED]' : (contact?.email ?? ''),
      contact?.is_locked_by_plan ? 'true' : 'false',
      ...fields.map((f) => answers[f.id] ?? ''),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
