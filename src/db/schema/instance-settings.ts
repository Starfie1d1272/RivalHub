import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { storedAssets } from "./stored-assets";

/** AES-256-GCM envelope produced by the application configuration master key. */
export interface EncryptedSecret {
  algorithm: "aes-256-gcm";
  /** base64, 12 bytes */
  iv: string;
  /** base64, 16 bytes */
  authTag: string;
  /** base64 */
  ciphertext: string;
}

export interface InstanceSmtpConfig {
  host: string | null;
  port: number | null;
  secure: boolean;
  user: string | null;
  pass: EncryptedSecret | null;
  from: string | null;
}

export interface InstanceSteamConfig {
  apiKey: EncryptedSecret | null;
}

export interface InstanceOcrConfig {
  provider: string;
  apiUrl: string | null;
  model: string | null;
  apiKey: EncryptedSecret | null;
}

export interface InstanceTurnstileConfig {
  siteKey: string | null;
  secretKey: EncryptedSecret | null;
}

export const INSTANCE_SERVICE_KEYS = ["smtp", "steam", "ocr", "turnstile"] as const;
export type InstanceServiceKey = (typeof INSTANCE_SERVICE_KEYS)[number];

export type InstanceServiceTestStatus = "unknown" | "success" | "failure";

export interface InstanceServiceTestResult {
  lastTestedAt: string | null;
  lastTestStatus: InstanceServiceTestStatus;
  lastTestSummary: string | null;
}

export type InstanceServiceTestResults = Partial<
  Record<InstanceServiceKey, InstanceServiceTestResult>
>;

/**
 * Single-row application configuration. The singleton `id = 1` row is created
 * by the active migration chain; there is no second configuration table.
 */
export const instanceSettings = pgTable(
  "instance_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** Set once the first super_admin exists; the restore branch is closed forever. */
    setupClaimedAt: timestamp("setup_claimed_at", { withTimezone: true }),
    setupCompletedAt: timestamp("setup_completed_at", { withTimezone: true }),
    /** Set the first time the one-time setup token is exchanged; it never works twice. */
    setupTokenConsumedAt: timestamp("setup_token_consumed_at", { withTimezone: true }),
    /** Restore request currently holding the restore branch; cleared once it fails. */
    setupRestoreRequestId: text("setup_restore_request_id"),

    organizationName: text("organization_name"),
    organizationShortName: text("organization_short_name"),
    siteDescription: text("site_description"),
    logoAssetId: uuid("logo_asset_id"),

    publicRegistrationEnabled: boolean("public_registration_enabled").notNull().default(false),

    smtpConfig: jsonb("smtp_config").$type<InstanceSmtpConfig>(),
    steamConfig: jsonb("steam_config").$type<InstanceSteamConfig>(),
    ocrConfig: jsonb("ocr_config").$type<InstanceOcrConfig>(),
    turnstileConfig: jsonb("turnstile_config").$type<InstanceTurnstileConfig>(),
    serviceTestResults: jsonb("service_test_results")
      .$type<InstanceServiceTestResults>()
      .notNull()
      .default(sql`'{}'::jsonb`),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("instance_settings_singleton_check", sql`${t.id} = 1`),
    check(
      "instance_settings_setup_shape_check",
      sql`${t.setupCompletedAt} IS NULL OR (${t.setupClaimedAt} IS NOT NULL AND ${t.setupCompletedAt} >= ${t.setupClaimedAt})`,
    ),
    foreignKey({
      columns: [t.logoAssetId],
      foreignColumns: [storedAssets.id],
      name: "instance_settings_logo_asset_id_stored_assets_id_fk",
    }).onDelete("set null"),
  ],
);

export type InstanceSettings = typeof instanceSettings.$inferSelect;
export type NewInstanceSettings = typeof instanceSettings.$inferInsert;
