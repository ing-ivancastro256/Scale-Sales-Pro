'use client';

import { z } from 'zod';
import type { LocalAuthAccount, TableName } from '@/types/database';
import { ALL_TABLE_NAMES } from '@/lib/db/schema';
import {
  localAuthClear,
  localAuthGetAll,
  localAuthPut,
} from '@/lib/db/indexeddb';
import { localPrefsStore } from '@/lib/db/local-storage';
import { localRepositories } from '@/repositories/local';
import {
  SEED_VERSION,
  seedDemoAccountData,
  seedGlobalData,
} from '@/repositories/seed';

export const BACKUP_FORMAT = 'scale-sales-pro-backup';
export const BACKUP_SCHEMA_VERSION = 1;

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schema_version: z.literal(BACKUP_SCHEMA_VERSION),
  exported_at: z.string(),
  tables: z.record(z.string(), z.array(z.unknown())),
  local_auth_accounts: z
    .array(
      z.object({
        id: z.string(),
        email: z.string(),
        password_hash: z.string(),
        onboarding_completed: z.boolean(),
        created_at: z.string(),
      }),
    )
    .optional(),
});

export interface BackupPayload {
  format: typeof BACKUP_FORMAT;
  schema_version: typeof BACKUP_SCHEMA_VERSION;
  exported_at: string;
  tables: Record<TableName, unknown[]>;
  local_auth_accounts?: LocalAuthAccount[];
}

export interface BackupService {
  exportJson(): Promise<{ payload: BackupPayload; totalRecords: number; filename: string }>;
  parseAndValidate(jsonText: string): { ok: true; payload: BackupPayload; totalRecords: number } | { ok: false };
  importPayload(payload: BackupPayload): Promise<{ totalRecords: number }>;
  resetToDemo(): Promise<void>;
  clearToEmpty(): Promise<void>;
}

function countPayloadRecords(tables: Record<string, unknown[]>): number {
  let total = 0;
  for (const key of ALL_TABLE_NAMES) {
    const arr = tables[key];
    if (Array.isArray(arr)) total += arr.length;
  }
  return total;
}

export const localBackupService: BackupService = {
  async exportJson() {
    const tables = await localRepositories.system.dumpAll();
    const localAuth = await localAuthGetAll();
    const exportedAt = new Date().toISOString();
    const payload: BackupPayload = {
      format: BACKUP_FORMAT,
      schema_version: BACKUP_SCHEMA_VERSION,
      exported_at: exportedAt,
      tables,
      local_auth_accounts: localAuth,
    };

    const dateTag = exportedAt.slice(0, 10);
    return {
      payload,
      totalRecords: countPayloadRecords(tables),
      filename: `scale-sales-pro-backup-${dateTag}.json`,
    };
  },

  parseAndValidate(jsonText: string) {
    try {
      const raw = JSON.parse(jsonText) as unknown;
      const parsed = backupSchema.safeParse(raw);
      if (!parsed.success) return { ok: false };

      const normalizedTables = {} as Record<TableName, unknown[]>;
      for (const name of ALL_TABLE_NAMES) {
        const list = parsed.data.tables[name];
        normalizedTables[name] = Array.isArray(list) ? list : [];
      }

      const payload: BackupPayload = {
        format: BACKUP_FORMAT,
        schema_version: BACKUP_SCHEMA_VERSION,
        exported_at: parsed.data.exported_at,
        tables: normalizedTables,
        local_auth_accounts: parsed.data.local_auth_accounts,
      };

      return {
        ok: true,
        payload,
        totalRecords: countPayloadRecords(normalizedTables),
      };
    } catch {
      return { ok: false };
    }
  },

  async importPayload(payload: BackupPayload) {
    await localRepositories.system.restoreAll(payload.tables);
    await localAuthClear();
    if (payload.local_auth_accounts && payload.local_auth_accounts.length > 0) {
      for (const account of payload.local_auth_accounts) {
        await localAuthPut(account);
      }
    }
    localPrefsStore.setSeedVersion(SEED_VERSION);
    return { totalRecords: countPayloadRecords(payload.tables) };
  },

  async resetToDemo() {
    await localRepositories.system.clearBusinessTables();
    await localAuthClear();
    await seedGlobalData();
    await seedDemoAccountData();
    localPrefsStore.setSeedVersion(SEED_VERSION);
    localPrefsStore.clearSession();
  },

  async clearToEmpty() {
    await localRepositories.system.clearBusinessTables();
    await localAuthClear();
    await seedGlobalData();
    localPrefsStore.setSeedVersion(SEED_VERSION);
    localPrefsStore.clearSession();
  },
};

export function triggerJsonDownload(payload: BackupPayload, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
