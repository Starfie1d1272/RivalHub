import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { identityLinkRequests } from "./identity";
import { users } from "./users";

export const authCredentials = pgTable(
  "auth_credentials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "restrict" }),
    emailConfirmedAt: timestamp("email_confirmed_at", { withTimezone: true }),
    /**
     * Set only for the account created by the instance setup wizard. Password
     * login stays available while email ownership is still unproven.
     */
    setupProvisionedAt: timestamp("setup_provisioned_at", { withTimezone: true }),
    status: text("status", { enum: ["active", "revoked"] })
      .notNull()
      .default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("auth_credentials_normalized_email", sql`${t.email} = lower(trim(${t.email}))`),
    check("auth_credentials_status", sql`${t.status} in ('active', 'revoked')`),
    index("auth_credentials_user_idx").on(t.userId),
  ],
).enableRLS();

export const authPendingSignups = pgTable(
  "auth_pending_signups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_pending_signups_expiry_idx").on(t.expiresAt)],
).enableRLS();

export const authEmailTokens = pgTable(
  "auth_email_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    purpose: text("purpose", {
      enum: ["signup", "password_reset", "reverify", "link_identity"],
    }).notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    email: text("email").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    credentialId: uuid("credential_id").references(() => authCredentials.id, {
      onDelete: "cascade",
    }),
    linkRequestId: uuid("link_request_id").references(() => identityLinkRequests.id, {
      onDelete: "cascade",
    }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "auth_email_tokens_purpose",
      sql`${t.purpose} in ('signup', 'password_reset', 'reverify', 'link_identity')`,
    ),
    check("auth_email_tokens_sha256", sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`),
    index("auth_email_tokens_email_created_idx").on(t.email, t.createdAt),
    index("auth_email_tokens_expiry_idx").on(t.expiresAt),
  ],
).enableRLS();
