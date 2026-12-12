import { sql } from "drizzle-orm";
import {
  pgTable,
  primaryKey,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  uniqueIndex,
  pgEnum,
  check,
  index,
  jsonb,
} from "drizzle-orm/pg-core";
import { seasons } from "./seasons";
import { matches } from "./matches";
import { users } from "./users";

export const mizarPairingIntentStatusEnum = pgEnum("mizar_pairing_intent_status", [
  "pending",
  "authorized",
  "expired",
]);

/** Browser authorization intent. Only the Mizar process receives the raw poll token. */
export const mizarPairingIntents = pgTable(
  "mizar_pairing_intents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pollTokenHash: text("poll_token_hash").notNull().unique(),
    status: mizarPairingIntentStatusEnum("status").notNull().default("pending"),
    competitionId: uuid("competition_id").references(() => seasons.id),
    authorizedByUserId: uuid("authorized_by_user_id").references(() => users.id, {
      onDelete: "restrict",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    authorizedAt: timestamp("authorized_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    statusShape: check(
      "mizar_pairing_intents_status_shape_check",
      sql`(${t.status} = 'pending' AND ${t.competitionId} IS NULL AND ${t.authorizedByUserId} IS NULL AND ${t.authorizedAt} IS NULL) OR (${t.status} = 'authorized' AND ${t.competitionId} IS NOT NULL AND ${t.authorizedByUserId} IS NOT NULL AND ${t.authorizedAt} IS NOT NULL) OR (${t.status} = 'expired')`,
    ),
    expiryIndex: index("mizar_pairing_intents_expires_at_idx").on(t.expiresAt),
  }),
);

export const mizarInstallations = pgTable("mizar_installations", {
  id: uuid("id").defaultRandom().primaryKey(),
  competitionId: uuid("competition_id")
    .notNull()
    .references(() => seasons.id),
  pairingIntentId: uuid("pairing_intent_id")
    .notNull()
    .unique()
    .references(() => mizarPairingIntents.id, { onDelete: "restrict" }),
  authorizedByUserId: uuid("authorized_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  credentialHash: text("credential_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

// Low-frequency authority and reliable continuity only. No live frame columns.
export const matchLiveSessions = pgTable(
  "match_live_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    installationId: uuid("installation_id")
      .notNull()
      .references(() => mizarInstallations.id),
    producerInstanceId: text("producer_instance_id").notNull(),
    liveSessionId: text("live_session_id").notNull(),
    contextRevision: text("context_revision").notNull(),
    authorityRevision: integer("authority_revision").notNull(),
    programSourceGeneration: integer("program_source_generation").notNull(),
    mapEpoch: integer("map_epoch").notNull(),
    lastReliableSeq: integer("last_reliable_seq").notNull().default(-1),
    lastReliableEventAt: timestamp("last_reliable_event_at", { withTimezone: true }),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    closeReason: text("close_reason"),
    leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true })
      .notNull()
      .default(sql`statement_timestamp() + interval '24 hours'`),
    identityHealth: text("identity_health").notNull().default("unknown"),
    lineupHealth: text("lineup_health").notNull().default("unknown"),
    observedLineupSteam64: text("observed_lineup_steam64").array(),
    continuityHealth: text("continuity_health").notNull().default("unknown"),
    autoCanonicalizationArmed: boolean("auto_canonicalization_armed").notNull().default(false),
    manualTakeoverMapEpoch: integer("manual_takeover_map_epoch"),
    currentMapId: uuid("current_map_id"),
    mapExecutionPhase: text("map_execution_phase").notNull().default("waiting"),
  },
  (t) => [
    uniqueIndex("match_one_active_live_source")
      .on(t.matchId)
      .where(sql`${t.closedAt} IS NULL`),
  ],
);

export const mizarClaimReceipts = pgTable(
  "mizar_claim_receipts",
  {
    installationId: uuid("installation_id")
      .notNull()
      .references(() => mizarInstallations.id),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    requestId: uuid("request_id").notNull(),
    // Null fences a request that did not acquire authority.
    sourceId: uuid("source_id").references(() => matchLiveSessions.id),
  },
  (t) => [primaryKey({ columns: [t.installationId, t.matchId, t.requestId] })],
);

export const mizarLegacyClaimFences = pgTable(
  "mizar_legacy_claim_fences",
  {
    installationId: uuid("installation_id")
      .notNull()
      .references(() => mizarInstallations.id, { onDelete: "cascade" }),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    producerInstanceId: text("producer_instance_id").notNull(),
    liveSessionId: text("live_session_id").notNull(),
  },
  (t) => [
    primaryKey({
      name: "mizar_legacy_claim_fences_scope_pk",
      columns: [t.installationId, t.matchId, t.producerInstanceId, t.liveSessionId],
    }),
  ],
);

export const mizarReliableReceipts = pgTable(
  "mizar_reliable_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => matchLiveSessions.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key").notNull(),
    eventHash: text("event_hash").notNull(),
    kind: text("kind").notNull(),
    parentEventKey: text("parent_event_key"),
    mapEndScope: jsonb("map_end_scope").$type<{
      mapId: string;
      receivedMapId: string | null;
      mapName: string | null;
      contextRevision: string;
      producerInstanceId: string;
      liveSessionId: string | null;
      programSourceGeneration: number;
      programReceiveSequence: number | null;
      mapEpoch: number;
      runtimeSeq: number;
    }>(),
    outcome: text("outcome").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("mizar_reliable_receipt_dedupe").on(t.sessionId, t.idempotencyKey)],
);
