'use client';

import type {
  ApiKey,
  CustomDomain,
  EmailLog,
  EmailTemplate,
  Funnel,
  Integration,
  IntegrationProvider,
  JsonObject,
  OutboundWebhook,
  PlanEntitlement,
  VirtualCard,
} from '@/types/database';
import {
  buildSimulatedApiKeyMeta,
  generateVerificationToken,
  normalizeDomainInput,
  validateDomainSyntax,
  validateHttpsUrl,
} from '@/domain/integrations';
import { evaluateNumericLimit } from '@/domain/entitlements';
import { generateId, nowUtc } from '@/domain/ids';
import { localRepositories } from '@/repositories/local';

export interface IntegrationsDataset {
  integrations: Integration[];
  customDomains: CustomDomain[];
  emailTemplates: EmailTemplate[];
  emailLog: EmailLog[];
  apiKeys: ApiKey[];
  outboundWebhooks: OutboundWebhook[];
  funnels: Funnel[];
  virtualCards: VirtualCard[];
}

export async function loadIntegrationsDataset(
  organizationId: string,
): Promise<IntegrationsDataset> {
  const [
    integrations,
    customDomains,
    emailTemplates,
    emailLog,
    apiKeys,
    outboundWebhooks,
    funnels,
    virtualCards,
  ] = await Promise.all([
    localRepositories.integrations.listByOrganization(organizationId),
    localRepositories.customDomains.listByOrganization(organizationId),
    localRepositories.emailTemplates.listAvailable(organizationId),
    localRepositories.emailLog.listByOrganization(organizationId),
    localRepositories.apiKeys.listByOrganization(organizationId),
    localRepositories.outboundWebhooks.listByOrganization(organizationId),
    localRepositories.funnels.listByOrganization(organizationId),
    localRepositories.virtualCards.listByOrganization(organizationId),
  ]);

  return {
    integrations,
    customDomains: [...customDomains].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    emailTemplates,
    emailLog: [...emailLog].sort((a, b) =>
      (b.sent_at ?? b.created_at).localeCompare(a.sent_at ?? a.created_at),
    ),
    apiKeys: [...apiKeys].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    outboundWebhooks: [...outboundWebhooks].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    funnels,
    virtualCards,
  };
}

export async function saveIntegrationConfig(params: {
  organizationId: string;
  provider: IntegrationProvider;
  config: JsonObject;
  connect: boolean;
}): Promise<Integration> {
  const list = await localRepositories.integrations.listByOrganization(params.organizationId);
  const existing = list.find((i) => i.provider === params.provider);
  const ts = nowUtc();

  return localRepositories.integrations.upsert({
    id: existing?.id ?? generateId(),
    organization_id: params.organizationId,
    provider: params.provider,
    status: params.connect ? 'connected' : 'disconnected',
    config: {
      ...(existing?.config ?? {}),
      ...params.config,
    },
    connected_at: params.connect ? existing?.connected_at ?? ts : null,
    created_at: existing?.created_at ?? ts,
    updated_at: ts,
  });
}

export async function testIntegrationConnection(integration: Integration): Promise<Integration> {
  const ts = nowUtc();
  return localRepositories.integrations.upsert({
    ...integration,
    status: 'connected',
    connected_at: integration.connected_at ?? ts,
    config: {
      ...(integration.config ?? {}),
      last_tested_at: ts,
      simulation_mode: true,
    },
    updated_at: ts,
  });
}

export async function createCustomDomain(params: {
  organizationId: string;
  entitlements: PlanEntitlement[];
  rawDomain: string;
  targetType: 'card' | 'funnel';
  targetId: string;
}): Promise<
  | { ok: true; domain: CustomDomain }
  | { ok: false; reason: 'invalid_domain' | 'duplicate_domain' | 'limit_reached' }
> {
  const normalized = normalizeDomainInput(params.rawDomain);
  if (!validateDomainSyntax(normalized)) {
    return { ok: false, reason: 'invalid_domain' };
  }

  const existingOrgDomains = await localRepositories.customDomains.listByOrganization(
    params.organizationId,
  );
  const limitEval = evaluateNumericLimit(
    params.entitlements,
    'max_custom_domains',
    existingOrgDomains.length,
  );
  if (!limitEval.canAddMore) {
    return { ok: false, reason: 'limit_reached' };
  }

  const globalMatch = await localRepositories.customDomains.getByDomain(normalized);
  if (globalMatch) {
    return { ok: false, reason: 'duplicate_domain' };
  }

  const ts = nowUtc();
  const domain = await localRepositories.customDomains.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    domain: normalized,
    status: 'pending',
    verification_token: generateVerificationToken(),
    target_type: params.targetType,
    target_id: params.targetId,
    verified_at: null,
    created_at: ts,
    updated_at: ts,
  });

  return { ok: true, domain };
}

export async function verifyCustomDomainSimulated(domain: CustomDomain): Promise<CustomDomain> {
  const ts = nowUtc();
  return localRepositories.customDomains.upsert({
    ...domain,
    status: 'active',
    verified_at: domain.verified_at ?? ts,
    updated_at: ts,
  });
}

export async function updateCustomDomainTarget(params: {
  domain: CustomDomain;
  targetType: 'card' | 'funnel';
  targetId: string;
}): Promise<CustomDomain> {
  return localRepositories.customDomains.upsert({
    ...params.domain,
    target_type: params.targetType,
    target_id: params.targetId,
    updated_at: nowUtc(),
  });
}

export async function deleteCustomDomain(organizationId: string, id: string): Promise<void> {
  return localRepositories.customDomains.delete(organizationId, id);
}

export async function sendSimulatedTestEmail(params: {
  organizationId: string;
  templateKey: string;
  toEmail: string;
  contactId?: string | null;
}): Promise<EmailLog> {
  const ts = nowUtc();
  return localRepositories.emailLog.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    template_key: params.templateKey,
    to_email: params.toEmail.trim().toLowerCase(),
    contact_id: params.contactId ?? null,
    status: 'sent',
    provider_message_id: `sim_resend_${generateId().slice(0, 12)}`,
    sent_at: ts,
    created_at: ts,
    updated_at: ts,
  });
}

export async function saveEmailTemplateOverride(params: {
  organizationId: string;
  existing?: EmailTemplate | null;
  baseTemplate: EmailTemplate;
  subject: string;
  body: string;
}): Promise<EmailTemplate> {
  const ts = nowUtc();
  const isCustom = params.existing && !params.existing.is_system;
  return localRepositories.emailTemplates.upsert({
    id: isCustom && params.existing ? params.existing.id : generateId(),
    organization_id: params.organizationId,
    template_key: params.baseTemplate.template_key,
    locale: params.baseTemplate.locale,
    translation_group_id: params.baseTemplate.translation_group_id,
    subject: params.subject.trim(),
    body: params.body,
    is_system: false,
    created_at: isCustom && params.existing ? params.existing.created_at : ts,
    updated_at: ts,
  });
}

export async function resetEmailTemplateOverride(
  organizationId: string,
  templateId: string,
): Promise<void> {
  return localRepositories.emailTemplates.deletePersonal(organizationId, templateId);
}

export async function createSimulatedApiKey(params: {
  organizationId: string;
  name: string;
  scopes: string[];
}): Promise<ApiKey> {
  const meta = buildSimulatedApiKeyMeta();
  const ts = nowUtc();
  return localRepositories.apiKeys.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    name: params.name.trim(),
    key_hash: meta.keyHash,
    last4: meta.last4,
    scopes: params.scopes,
    last_used_at: null,
    revoked_at: null,
    created_at: ts,
    updated_at: ts,
  });
}

export async function revokeApiKey(key: ApiKey): Promise<ApiKey> {
  const ts = nowUtc();
  return localRepositories.apiKeys.upsert({
    ...key,
    revoked_at: key.revoked_at ?? ts,
    updated_at: ts,
  });
}

export async function createOutboundWebhook(params: {
  organizationId: string;
  url: string;
  events: string[];
}): Promise<{ ok: true; webhook: OutboundWebhook } | { ok: false; reason: 'invalid_url' }> {
  if (!validateHttpsUrl(params.url)) {
    return { ok: false, reason: 'invalid_url' };
  }
  const ts = nowUtc();
  const webhook = await localRepositories.outboundWebhooks.upsert({
    id: generateId(),
    organization_id: params.organizationId,
    url: params.url.trim(),
    events: params.events,
    secret_ref: `phase_b_vault_${generateId().slice(0, 8)}`,
    is_active: true,
    created_at: ts,
    updated_at: ts,
  });
  return { ok: true, webhook };
}

export async function toggleOutboundWebhook(webhook: OutboundWebhook): Promise<OutboundWebhook> {
  return localRepositories.outboundWebhooks.upsert({
    ...webhook,
    is_active: !webhook.is_active,
    updated_at: nowUtc(),
  });
}

export async function deleteOutboundWebhook(organizationId: string, id: string): Promise<void> {
  return localRepositories.outboundWebhooks.delete(organizationId, id);
}
