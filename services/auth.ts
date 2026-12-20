'use client';

import type {
  LocalAuthAccount,
  Organization,
  OrganizationMember,
  Profile,
  Subscription,
} from '@/types/database';
import type { LocaleCode } from '@/i18n';
import {
  dbPutMany,
  localAuthGetByEmail,
  localAuthGetById,
  localAuthPut,
} from '@/lib/db/indexeddb';
import { localPrefsStore } from '@/lib/db/local-storage';
import { localRepositories } from '@/repositories/local';
import {
  DEMO_CREDENTIALS,
  SEED_IDS,
  buildDefaultPipelineAndStages,
  buildDefaultStylePreset,
  seedDemoAccountData,
} from '@/repositories/seed';
import { generateId, localSimulatedHash, nowUtc, slugify } from '@/domain/ids';

export interface AuthSession {
  user: Profile;
  organization: Organization;
  organizations: Organization[];
  member: OrganizationMember;
  onboardingCompleted: boolean;
}

export interface RegisterInput {
  fullName: string;
  organizationName: string;
  email: string;
  password: string;
  locale: LocaleCode;
  timezone: string;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  errorCode?: 'invalid_credentials' | 'email_exists' | 'unknown';
}

export interface AuthService {
  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signInDemo(): Promise<AuthResult>;
  register(input: RegisterInput): Promise<AuthResult>;
  completeOnboarding(
    userId: string,
    orgId: string,
    updates: {
      fullName: string;
      organizationName: string;
      locale: LocaleCode;
      timezone: string;
      currency: string;
    },
  ): Promise<AuthSession | null>;
  switchOrganization(orgId: string): Promise<AuthSession | null>;
  signOut(): Promise<void>;
}

async function hydrateSession(userId: string): Promise<AuthSession | null> {
  const user = await localRepositories.profiles.getById(userId);
  if (!user) return null;

  const organizations = await localRepositories.organizations.listForUser(userId);
  if (organizations.length === 0) return null;

  const preferredOrgId = localPrefsStore.getActiveOrgId();
  const organization =
    organizations.find((o) => o.id === preferredOrgId) ?? organizations[0];

  const members = await localRepositories.organizations.listMembers(organization.id);
  const member = members.find((m) => m.user_id === userId && m.status === 'active');
  if (!member) return null;

  const authAccount = await localAuthGetById(userId);
  localPrefsStore.setSessionUserId(userId);
  localPrefsStore.setActiveOrgId(organization.id);

  return {
    user,
    organization,
    organizations,
    member,
    onboardingCompleted: authAccount?.onboarding_completed ?? true,
  };
}

export const localAuthService: AuthService = {
  async getSession() {
    const userId = localPrefsStore.getSessionUserId();
    if (!userId) return null;
    return hydrateSession(userId);
  },

  async signIn(email: string, password: string): Promise<AuthResult> {
    try {
      const normalized = email.trim().toLowerCase();
      const account = await localAuthGetByEmail(normalized);
      if (!account || account.password_hash !== localSimulatedHash(password)) {
        return { ok: false, errorCode: 'invalid_credentials' };
      }
      const session = await hydrateSession(account.id);
      if (!session) return { ok: false, errorCode: 'invalid_credentials' };
      return { ok: true, session };
    } catch {
      return { ok: false, errorCode: 'unknown' };
    }
  },

  async signInDemo(): Promise<AuthResult> {
    const existing = await localAuthGetByEmail(DEMO_CREDENTIALS.email);
    if (!existing) {
      await seedDemoAccountData();
    }
    return this.signIn(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
  },

  async register(input: RegisterInput): Promise<AuthResult> {
    try {
      const normalizedEmail = input.email.trim().toLowerCase();
      const existing = await localAuthGetByEmail(normalizedEmail);
      if (existing) {
        return { ok: false, errorCode: 'email_exists' };
      }

      const freePlan = await localRepositories.plans.getPlanByCode('free');
      const freePlanId = freePlan?.id ?? SEED_IDS.planFree;

      const ts = nowUtc();
      const userId = generateId();
      const orgId = generateId();
      const baseSlug = slugify(input.organizationName);
      const existingSlug = await localRepositories.organizations.getBySlug(baseSlug);
      const uniqueSlug = existingSlug ? `${baseSlug}-${userId.slice(0, 4)}` : baseSlug;

      const authAccount: LocalAuthAccount = {
        id: userId,
        email: normalizedEmail,
        password_hash: localSimulatedHash(input.password),
        onboarding_completed: false,
        created_at: ts,
      };

      const profile: Profile = {
        id: userId,
        email: normalizedEmail,
        full_name: input.fullName.trim(),
        avatar_path: null,
        timezone: input.timezone || 'America/Lima',
        created_at: ts,
        updated_at: ts,
      };

      const org: Organization = {
        id: orgId,
        name: input.organizationName.trim(),
        slug: uniqueSlug,
        status: 'active',
        locale: input.locale,
        default_timezone: input.timezone || 'America/Lima',
        default_currency: 'USD',
        plan_id: freePlanId,
        referred_by_affiliate_id: null,
        referral_code_used: null,
        brand_name: null,
        brand_logo_path: null,
        brand_primary_color: null,
        created_at: ts,
        updated_at: ts,
      };

      const member: OrganizationMember = {
        id: generateId(),
        organization_id: orgId,
        user_id: userId,
        role: 'owner',
        status: 'active',
        invited_email: normalizedEmail,
        invited_at: ts,
        joined_at: ts,
        created_at: ts,
        updated_at: ts,
      };

      const subscription: Subscription = {
        id: generateId(),
        organization_id: orgId,
        plan_id: freePlanId,
        status: 'active',
        billing_interval: 'month',
        payment_provider: 'manual',
        external_subscription_id: `local-free-${orgId.slice(0, 8)}`,
        external_customer_ref: null,
        offer_id: null,
        current_period_start: ts,
        current_period_end: null,
        cancel_at_period_end: false,
        canceled_at: null,
        referred_by_affiliate_id: null,
        created_at: ts,
        updated_at: ts,
      };

      const stylePreset = buildDefaultStylePreset(orgId, generateId());
      const { pipeline, stages } = buildDefaultPipelineAndStages(orgId, generateId(), input.locale);

      await localAuthPut(authAccount);
      await localRepositories.profiles.upsert(profile);
      await localRepositories.organizations.upsert(org);
      await localRepositories.organizations.upsertMember(member);
      await localRepositories.subscriptions.upsert(subscription);
      await localRepositories.stylePresets.upsert(stylePreset);
      await localRepositories.pipelines.upsert(pipeline);
      await dbPutMany('pipeline_stages', stages);

      localPrefsStore.setSessionUserId(userId);
      localPrefsStore.setActiveOrgId(orgId);
      localPrefsStore.setPreAuthLocale(input.locale);

      const session = await hydrateSession(userId);
      return session ? { ok: true, session } : { ok: false, errorCode: 'unknown' };
    } catch {
      return { ok: false, errorCode: 'unknown' };
    }
  },

  async completeOnboarding(userId, orgId, updates) {
    const user = await localRepositories.profiles.getById(userId);
    const org = await localRepositories.organizations.getById(orgId);
    const authAccount = await localAuthGetById(userId);
    if (!user || !org || !authAccount) return null;

    const ts = nowUtc();
    await localRepositories.profiles.upsert({
      ...user,
      full_name: updates.fullName.trim(),
      timezone: updates.timezone,
      updated_at: ts,
    });

    await localRepositories.organizations.upsert({
      ...org,
      name: updates.organizationName.trim(),
      locale: updates.locale,
      default_timezone: updates.timezone,
      default_currency: updates.currency,
      updated_at: ts,
    });

    await localAuthPut({
      ...authAccount,
      onboarding_completed: true,
    });

    localPrefsStore.setPreAuthLocale(updates.locale);
    return hydrateSession(userId);
  },

  async switchOrganization(orgId: string) {
    const userId = localPrefsStore.getSessionUserId();
    if (!userId) return null;
    localPrefsStore.setActiveOrgId(orgId);
    return hydrateSession(userId);
  },

  async signOut() {
    localPrefsStore.clearSession();
  },
};
