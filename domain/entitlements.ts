import type { EntitlementKey, PlanEntitlement } from '@/types/database';

export interface LimitEvaluation {
  key: EntitlementKey;
  used: number;
  limit: number | null;
  isUnlimited: boolean;
  percent: number;
  status: 'ok' | 'warning' | 'reached';
  canAddMore: boolean;
}

export function getEntitlementMap(
  entitlements: PlanEntitlement[],
): Record<string, PlanEntitlement> {
  const map: Record<string, PlanEntitlement> = {};
  for (const item of entitlements) {
    map[item.key] = item;
  }
  return map;
}

export function hasFeatureEntitlement(
  entitlements: PlanEntitlement[],
  key: EntitlementKey,
): boolean {
  const found = entitlements.find((e) => e.key === key);
  return Boolean(found?.value_bool);
}

export function evaluateNumericLimit(
  entitlements: PlanEntitlement[],
  key: EntitlementKey,
  used: number,
): LimitEvaluation {
  const found = entitlements.find((e) => e.key === key);
  if (!found || found.is_unlimited) {
    return {
      key,
      used,
      limit: null,
      isUnlimited: true,
      percent: 0,
      status: 'ok',
      canAddMore: true,
    };
  }

  const limit = found.value_int ?? 0;
  if (limit <= 0) {
    return {
      key,
      used,
      limit: 0,
      isUnlimited: false,
      percent: used > 0 ? 100 : 0,
      status: 'reached',
      canAddMore: false,
    };
  }

  const percent = Math.min(100, Math.round((used / limit) * 100));
  const status = used >= limit ? 'reached' : percent >= 80 ? 'warning' : 'ok';

  return {
    key,
    used,
    limit,
    isUnlimited: false,
    percent,
    status,
    canAddMore: used < limit,
  };
}
