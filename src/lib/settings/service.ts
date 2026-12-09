import "server-only";

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";

import { db, type DB, type TxDb } from "@/db/client";
import {
  instanceSettings,
  storedAssets,
  type EncryptedSecret,
  type InstanceServiceKey,
  type InstanceServiceTestResult,
  type InstanceSettings,
} from "@/db/schema";
import { publicAssetPath } from "@/lib/assets-reference";
import { writeAuditInTx } from "@/lib/audit/write";
import { captureException } from "@/lib/observability/server";
import { decryptSecret, isEncryptedSecret, maskSecret, readConfigMasterKey } from "./crypto";
import type { MaskedSecret } from "./crypto";

export const INSTANCE_SETTINGS_ID = 1;

export type SettingsServiceGroup = "brand" | "smtp" | "steam" | "ocr" | "turnstile";

/**
 * A group is taken over by the deployment layer as a whole as soon as one of
 * its anchor variables holds a non-empty value. Only variables that actually
 * carry configuration are anchors: a compose default such as `SMTP_SECURE` or
 * `SILICONFLOW_MODEL` must never silently disable the database-backed form.
 */
export const SERVICE_GROUP_ENV_KEYS: Readonly<Record<SettingsServiceGroup, readonly string[]>> = {
  brand: [
    "RIVALHUB_ORGANIZATION_NAME",
    "RIVALHUB_ORGANIZATION_SHORT_NAME",
    "RIVALHUB_SITE_DESCRIPTION",
  ],
  smtp: ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASS"],
  steam: ["STEAM_API_KEY"],
  ocr: ["SILICONFLOW_API_KEY"],
  turnstile: ["TURNSTILE_SECRET_KEY", "NEXT_PUBLIC_TURNSTILE_SITE_KEY"],
};

export function isServiceGroupManagedByEnv(
  group: SettingsServiceGroup,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return SERVICE_GROUP_ENV_KEYS[group].some((name) => (env[name]?.trim() ?? "") !== "");
}

function envValue(name: string, env: NodeJS.ProcessEnv): string | null {
  const value = env[name]?.trim();
  return value ? value : null;
}

/** Reading settings must never take the whole site down; log and degrade instead. */
async function readRow(executor: DB | TxDb): Promise<InstanceSettings | null> {
  try {
    return await readRowStrict(executor);
  } catch (error) {
    captureException("settings.read.failure", error, {
      scope: "settings",
      operation: "read_instance_settings",
    });
    return null;
  }
}

/** Security-critical readers must fail closed instead of degrading to "not configured". */
async function readRowStrict(executor: DB | TxDb): Promise<InstanceSettings | null> {
  const rows = await executor
    .select()
    .from(instanceSettings)
    .where(eq(instanceSettings.id, INSTANCE_SETTINGS_ID))
    .limit(1);
  return rows[0] ?? null;
}

export async function readInstanceSettings(
  executor: DB | TxDb = db,
): Promise<InstanceSettings | null> {
  return readRow(executor);
}

/** Fail-closed variant for security-critical callers. */
export async function readInstanceSettingsStrict(
  executor: DB | TxDb = db,
): Promise<InstanceSettings | null> {
  return readRowStrict(executor);
}

function readStoredSecret(value: EncryptedSecret | null | undefined): string | null {
  if (!isEncryptedSecret(value)) return null;
  try {
    return decryptSecret(value, readConfigMasterKey());
  } catch (error) {
    captureException("settings.secret.decrypt_failure", error, {
      scope: "settings",
      operation: "decrypt_secret",
    });
    return null;
  }
}

export interface EffectiveSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string | null;
  pass: string | null;
  from: string;
  managedByEnv: boolean;
}

export async function readEffectiveSmtpConfig(
  env: NodeJS.ProcessEnv = process.env,
): Promise<EffectiveSmtpConfig | null> {
  if (isServiceGroupManagedByEnv("smtp", env)) {
    const host = envValue("SMTP_HOST", env);
    const from = envValue("SMTP_FROM", env);
    if (!host || !from) return null;
    const secure = env.SMTP_SECURE?.trim() === "true";
    const port = Number(env.SMTP_PORT?.trim() || (secure ? "465" : "587"));
    return {
      host,
      port,
      secure,
      user: envValue("SMTP_USER", env),
      pass: envValue("SMTP_PASS", env),
      from,
      managedByEnv: true,
    };
  }
  const stored = (await readRow(db))?.smtpConfig;
  if (!stored?.host || !stored.from) return null;
  const port = stored.port ?? (stored.secure ? 465 : 587);
  return {
    host: stored.host,
    port,
    secure: stored.secure,
    user: stored.user,
    pass: readStoredSecret(stored.pass),
    from: stored.from,
    managedByEnv: false,
  };
}

export async function readEffectiveSteamApiKey(
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
  if (isServiceGroupManagedByEnv("steam", env)) return envValue("STEAM_API_KEY", env);
  return readStoredSecret((await readRow(db))?.steamConfig?.apiKey);
}

export interface EffectiveOcrConfig {
  provider: string;
  apiUrl: string;
  model: string;
  apiKey: string;
  managedByEnv: boolean;
}

export const OCR_DEFAULT_API_URL = "https://api.siliconflow.cn/v1/chat/completions";
export const OCR_DEFAULT_MODEL = "Qwen/Qwen3.5-27B";

export async function readEffectiveOcrConfig(
  env: NodeJS.ProcessEnv = process.env,
): Promise<EffectiveOcrConfig | null> {
  if (isServiceGroupManagedByEnv("ocr", env)) {
    const apiKey = envValue("SILICONFLOW_API_KEY", env);
    if (!apiKey) return null;
    return {
      provider: envValue("OCR_PROVIDER", env) ?? "siliconflow",
      apiUrl: envValue("SILICONFLOW_API_URL", env) ?? OCR_DEFAULT_API_URL,
      model: envValue("SILICONFLOW_MODEL", env) ?? OCR_DEFAULT_MODEL,
      apiKey,
      managedByEnv: true,
    };
  }
  const stored = (await readRow(db))?.ocrConfig;
  const apiKey = readStoredSecret(stored?.apiKey);
  if (!stored || !apiKey) return null;
  return {
    provider: stored.provider,
    apiUrl: stored.apiUrl ?? OCR_DEFAULT_API_URL,
    model: stored.model ?? OCR_DEFAULT_MODEL,
    apiKey,
    managedByEnv: false,
  };
}

export interface EffectiveTurnstileConfig {
  siteKey: string | null;
  secretKey: string | null;
  managedByEnv: boolean;
}

export async function readEffectiveTurnstileConfig(
  env: NodeJS.ProcessEnv = process.env,
): Promise<EffectiveTurnstileConfig> {
  if (isServiceGroupManagedByEnv("turnstile", env)) {
    return {
      siteKey: envValue("NEXT_PUBLIC_TURNSTILE_SITE_KEY", env),
      secretKey: envValue("TURNSTILE_SECRET_KEY", env),
      managedByEnv: true,
    };
  }
  // A failed read must stop verification rather than silently skip the challenge.
  const stored = (await readRowStrict(db))?.turnstileConfig;
  return {
    siteKey: stored?.siteKey ?? null,
    secretKey: readStoredSecret(stored?.secretKey),
    managedByEnv: false,
  };
}

/**
 * Public projection of the same effective source: the browser only ever needs
 * the non-secret site key, and a transient read failure must not take the
 * whole site down — an absent widget still fails verification closed.
 */
export async function readEffectiveTurnstileSiteKey(
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
  if (isServiceGroupManagedByEnv("turnstile", env)) {
    return envValue("NEXT_PUBLIC_TURNSTILE_SITE_KEY", env);
  }
  return (await readRow(db))?.turnstileConfig?.siteKey ?? null;
}

export interface EffectiveBrand {
  name: string | null;
  shortName: string | null;
  description: string | null;
  logoAssetId: string | null;
  managedByEnv: boolean;
}

export async function readEffectiveBrand(
  env: NodeJS.ProcessEnv = process.env,
): Promise<EffectiveBrand> {
  if (isServiceGroupManagedByEnv("brand", env)) {
    return {
      name: envValue("RIVALHUB_ORGANIZATION_NAME", env),
      shortName: envValue("RIVALHUB_ORGANIZATION_SHORT_NAME", env),
      description: envValue("RIVALHUB_SITE_DESCRIPTION", env),
      logoAssetId: null,
      managedByEnv: true,
    };
  }
  const row = await readRow(db);
  return {
    name: row?.organizationName ?? null,
    shortName: row?.organizationShortName ?? null,
    description: row?.siteDescription ?? null,
    logoAssetId: row?.logoAssetId ?? null,
    managedByEnv: false,
  };
}

export interface InstanceSetupState {
  claimed: boolean;
  completed: boolean;
}

/** Uninitialised instances keep public self-registration and scheduling closed. */
export async function readInstanceSetupState(
  executor: DB | TxDb = db,
): Promise<InstanceSetupState> {
  const row = await readRow(executor);
  return { claimed: Boolean(row?.setupClaimedAt), completed: Boolean(row?.setupCompletedAt) };
}

export async function readPublicRegistrationEnabled(executor: DB | TxDb = db): Promise<boolean> {
  const row = await readRow(executor);
  return row?.publicRegistrationEnabled ?? false;
}

/**
 * Self-registration closes only on a positively completed instance whose
 * administrator switched it off. A missing or unreadable row must never lock
 * visitors out, and an instance that has not finished /setup is governed by the
 * setup gate instead.
 */
export async function isPublicRegistrationOpen(executor: DB | TxDb = db): Promise<boolean> {
  // A failed read must not be mistaken for "registration is open".
  const row = await readRowStrict(executor);
  if (!row?.setupCompletedAt) return true;
  return row.publicRegistrationEnabled;
}

/**
 * Guard-friendly read for public entrypoints: a missing or unreadable settings
 * row must never lock visitors out, so only a positively uninitialised
 * instance is reported as pending.
 */
export async function isInstanceSetupPending(executor: DB | TxDb = db): Promise<boolean> {
  const row = await readRow(executor);
  return row !== null && !row.setupCompletedAt;
}

/** An unclaimed instance has no administrator yet; only then is the restore branch open. */
export async function isInstanceSetupUnclaimed(executor: DB | TxDb = db): Promise<boolean> {
  const row = await readRow(executor);
  return row !== null && !row.setupClaimedAt && !row.setupCompletedAt;
}

export async function readInstanceLogoPath(executor: DB | TxDb = db): Promise<string | null> {
  const row = await readRow(executor);
  if (!row?.logoAssetId) return null;
  const [asset] = await executor
    .select({ contentHash: storedAssets.contentHash })
    .from(storedAssets)
    .where(eq(storedAssets.id, row.logoAssetId))
    .limit(1);
  return asset ? publicAssetPath(row.logoAssetId, asset.contentHash) : null;
}

export interface InstanceSettingsStatus {
  setup: InstanceSetupState;
  publicRegistrationEnabled: boolean;
  brand: EffectiveBrand;
  smtp: {
    managedByEnv: boolean;
    configured: boolean;
    host: string | null;
    port: number | null;
    secure: boolean | null;
    user: string | null;
    from: string | null;
    pass: MaskedSecret;
  };
  steam: { managedByEnv: boolean; apiKey: MaskedSecret };
  ocr: {
    managedByEnv: boolean;
    provider: string | null;
    apiUrl: string | null;
    model: string | null;
    apiKey: MaskedSecret;
  };
  turnstile: {
    managedByEnv: boolean;
    siteKey: string | null;
    secretKey: MaskedSecret;
  };
  tests: Partial<Record<InstanceServiceKey, InstanceServiceTestResult>>;
}

function masked(configured: boolean): MaskedSecret {
  return { configured, masked: true };
}

/** Browser-safe projection: secrets stay masked, plaintext never leaves the server. */
export async function readInstanceSettingsStatus(
  env: NodeJS.ProcessEnv = process.env,
): Promise<InstanceSettingsStatus> {
  const row = await readRow(db);
  const smtpManaged = isServiceGroupManagedByEnv("smtp", env);
  const steamManaged = isServiceGroupManagedByEnv("steam", env);
  const ocrManaged = isServiceGroupManagedByEnv("ocr", env);
  const turnstileManaged = isServiceGroupManagedByEnv("turnstile", env);
  const storedSmtp = row?.smtpConfig;
  const storedSecure = storedSmtp?.secure ?? true;
  return {
    setup: { claimed: Boolean(row?.setupClaimedAt), completed: Boolean(row?.setupCompletedAt) },
    publicRegistrationEnabled: row?.publicRegistrationEnabled ?? false,
    brand: await readEffectiveBrand(env),
    smtp: {
      managedByEnv: smtpManaged,
      configured: smtpManaged
        ? Boolean(envValue("SMTP_HOST", env) && envValue("SMTP_FROM", env))
        : Boolean(storedSmtp?.host && storedSmtp?.from),
      host: smtpManaged ? envValue("SMTP_HOST", env) : (storedSmtp?.host ?? null),
      port: smtpManaged
        ? Number(env.SMTP_PORT?.trim() || (env.SMTP_SECURE?.trim() === "true" ? "465" : "587"))
        : (storedSmtp?.port ?? (storedSecure ? 465 : 587)),
      secure: smtpManaged ? env.SMTP_SECURE?.trim() === "true" : (storedSmtp?.secure ?? null),
      user: smtpManaged ? envValue("SMTP_USER", env) : (storedSmtp?.user ?? null),
      from: smtpManaged ? envValue("SMTP_FROM", env) : (storedSmtp?.from ?? null),
      pass: smtpManaged
        ? masked(Boolean(envValue("SMTP_PASS", env)))
        : maskSecret(storedSmtp?.pass),
    },
    steam: {
      managedByEnv: steamManaged,
      apiKey: steamManaged
        ? masked(Boolean(envValue("STEAM_API_KEY", env)))
        : maskSecret(row?.steamConfig?.apiKey),
    },
    ocr: {
      managedByEnv: ocrManaged,
      provider: ocrManaged ? envValue("OCR_PROVIDER", env) : (row?.ocrConfig?.provider ?? null),
      apiUrl: ocrManaged ? envValue("SILICONFLOW_API_URL", env) : (row?.ocrConfig?.apiUrl ?? null),
      model: ocrManaged ? envValue("SILICONFLOW_MODEL", env) : (row?.ocrConfig?.model ?? null),
      apiKey: ocrManaged
        ? masked(Boolean(envValue("SILICONFLOW_API_KEY", env)))
        : maskSecret(row?.ocrConfig?.apiKey),
    },
    turnstile: {
      managedByEnv: turnstileManaged,
      siteKey: turnstileManaged
        ? envValue("NEXT_PUBLIC_TURNSTILE_SITE_KEY", env)
        : (row?.turnstileConfig?.siteKey ?? null),
      secretKey: turnstileManaged
        ? masked(Boolean(envValue("TURNSTILE_SECRET_KEY", env)))
        : maskSecret(row?.turnstileConfig?.secretKey),
    },
    tests: row?.serviceTestResults ?? {},
  };
}

export interface InstanceSettingsPatch {
  organizationName?: string | null;
  organizationShortName?: string | null;
  siteDescription?: string | null;
  logoAssetId?: string | null;
  publicRegistrationEnabled?: boolean;
  smtpConfig?: InstanceSettings["smtpConfig"];
  steamConfig?: InstanceSettings["steamConfig"];
  ocrConfig?: InstanceSettings["ocrConfig"];
  turnstileConfig?: InstanceSettings["turnstileConfig"];
}

const PATCH_SERVICE_KEYS: Partial<Record<keyof InstanceSettingsPatch, InstanceServiceKey>> = {
  smtpConfig: "smtp",
  steamConfig: "steam",
  ocrConfig: "ocr",
  turnstileConfig: "turnstile",
};

/**
 * The only writer for application configuration. Values take effect on the
 * next read; no container restart and no second configuration source exist.
 * Changing a service group invalidates that service's last test result, which
 * was measured against the previous configuration.
 */
export async function updateInstanceSettings(
  patch: InstanceSettingsPatch,
  actorId: string,
): Promise<void> {
  const changedGroups = Object.keys(patch) as Array<keyof InstanceSettingsPatch>;
  const invalidated = changedGroups
    .map((group) => PATCH_SERVICE_KEYS[group])
    .filter((service): service is InstanceServiceKey => service !== undefined);
  await db.transaction(async (tx) => {
    await tx
      .update(instanceSettings)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(instanceSettings.id, INSTANCE_SETTINGS_ID));
    if (invalidated.length > 0) {
      const keys = sql.join(
        invalidated.map((service) => sql`${service}`),
        sql`, `,
      );
      await tx.execute(sql`
        UPDATE instance_settings
        SET service_test_results = service_test_results - ARRAY[${keys}]::text[]
        WHERE id = ${INSTANCE_SETTINGS_ID}
      `);
    }
    await writeAuditInTx(tx, {
      action: "instance.settings.update",
      actorId,
      targetId: String(INSTANCE_SETTINGS_ID),
      meta: { fields: changedGroups },
    });
  });
}

/**
 * A single service result is written with `jsonb_set` so parallel tests of
 * different services can never overwrite each other's entry.
 */
export async function recordServiceTestResult(
  service: InstanceServiceKey,
  result: InstanceServiceTestResult,
  actorId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE instance_settings
      SET service_test_results = jsonb_set(
            service_test_results,
            ARRAY[${service}]::text[],
            ${JSON.stringify(result)}::jsonb,
            true
          ),
          updated_at = now()
      WHERE id = ${INSTANCE_SETTINGS_ID}
    `);
    await writeAuditInTx(tx, {
      action: "instance.service.test",
      actorId,
      targetId: String(INSTANCE_SETTINGS_ID),
      meta: { service, status: result.lastTestStatus },
    });
  });
}

/**
 * Claiming the instance happens in the same transaction that creates the first
 * super_admin. A false result means the instance was already claimed and the
 * restore branch stays permanently closed.
 */
export async function claimInstanceSetupInTx(tx: TxDb, now: Date): Promise<boolean> {
  const claimed = await tx
    .update(instanceSettings)
    .set({ setupClaimedAt: now, updatedAt: now })
    .where(
      and(eq(instanceSettings.id, INSTANCE_SETTINGS_ID), isNull(instanceSettings.setupClaimedAt)),
    )
    .returning({ id: instanceSettings.id });
  return claimed.length > 0;
}

/** Locking /setup for good; the wizard may be resumed by the created admin. */
export async function completeInstanceSetupInTx(tx: TxDb, now: Date): Promise<boolean> {
  const completed = await tx
    .update(instanceSettings)
    .set({ setupCompletedAt: now, updatedAt: now })
    .where(
      and(
        eq(instanceSettings.id, INSTANCE_SETTINGS_ID),
        isNotNull(instanceSettings.setupClaimedAt),
        isNull(instanceSettings.setupCompletedAt),
      ),
    )
    .returning({ id: instanceSettings.id });
  return completed.length > 0;
}

export const SETUP_CLAIM_LOCK_KEY = "rivalhub.setup.claim";

export type SetupTokenConsumption = "consumed" | "already_consumed" | "closed";

/**
 * The one-time setup token works exactly once. The advisory lock shared with
 * the claim transaction makes check-and-mark atomic against a concurrent
 * exchange or a claim that lands at the same moment.
 */
export async function consumeSetupToken(): Promise<SetupTokenConsumption> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${SETUP_CLAIM_LOCK_KEY}))`);
    const row = await readRowStrict(tx);
    if (!row) return "closed";
    if (row.setupClaimedAt || row.setupCompletedAt) return "closed";
    if (row.setupTokenConsumedAt) return "already_consumed";
    const now = new Date();
    const consumed = await tx
      .update(instanceSettings)
      .set({ setupTokenConsumedAt: now, updatedAt: now })
      .where(
        and(
          eq(instanceSettings.id, INSTANCE_SETTINGS_ID),
          isNull(instanceSettings.setupTokenConsumedAt),
        ),
      )
      .returning({ id: instanceSettings.id });
    return consumed.length > 0 ? "consumed" : "already_consumed";
  });
}
