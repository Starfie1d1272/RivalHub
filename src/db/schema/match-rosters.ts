import {
  check,
  pgEnum,
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { matches } from "./matches";
import { users } from "./users";
import { competitionEntries, eventRosterMembers } from "./competition-entries";

export const matchRosterSourceEnum = pgEnum("match_roster_source", [
  "participant",
  "system_default",
  "admin_select",
]);
export const matchRosterStatusEnum = pgEnum("match_roster_status", ["submitted", "confirmed"]);
export type MatchRosterStatus = (typeof matchRosterStatusEnum.enumValues)[number];

export const matchRosters = pgTable(
  "match_rosters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => competitionEntries.id),
    /** The participant who submitted; null for admin-selected or system-default lineups. */
    submittedBy: uuid("submitted_by").references(() => users.id),
    /** Provenance of the effective lineup: participant | system_default | admin_select. */
    source: matchRosterSourceEnum("source").notNull().default("participant"),
    status: matchRosterStatusEnum("status").notNull().default("submitted"),
    lockedAt: timestamp("locked_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    confirmedBy: text("confirmed_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    unq: unique().on(t.matchId, t.entryId),
    metadataShape: check(
      "match_rosters_metadata_shape_check",
      sql`(${t.source} = 'participant' AND ${t.submittedBy} IS NOT NULL) OR (${t.source} IN ('admin_select', 'system_default') AND ${t.submittedBy} IS NULL)`,
    ),
    confirmationShape: check(
      "match_rosters_confirmation_shape_check",
      sql`(${t.status} = 'submitted' AND ${t.confirmedAt} IS NULL AND ${t.confirmedBy} IS NULL) OR (${t.status} = 'confirmed' AND ${t.confirmedAt} IS NOT NULL AND ${t.confirmedBy} IS NOT NULL)`,
    ),
  }),
);

export const matchRosterPlayers = pgTable(
  "match_roster_players",
  {
    rosterId: uuid("roster_id")
      .notNull()
      .references(() => matchRosters.id, { onDelete: "cascade" }),
    eventRosterMemberId: uuid("event_roster_member_id")
      .notNull()
      .references(() => eventRosterMembers.id),
    gameplaySteam64: text("gameplay_steam64"),
    isStarter: boolean("is_starter").notNull().default(true),
    isVetoRepresentative: boolean("is_veto_representative").notNull().default(false),
  },
  (t) => ({
    pk: unique().on(t.rosterId, t.eventRosterMemberId),
    gameplaySteam64Shape: check(
      "match_roster_players_gameplay_steam64_shape_check",
      sql`${t.gameplaySteam64} IS NULL OR ${t.gameplaySteam64} ~ '^[0-9]{17}$'`,
    ),
    vetoRepresentativeIsStarter: check(
      "match_roster_players_veto_representative_is_starter_check",
      sql`NOT ${t.isVetoRepresentative} OR ${t.isStarter}`,
    ),
    oneVetoRepresentativePerRoster: uniqueIndex(
      "match_roster_players_one_veto_representative_per_roster",
    )
      .on(t.rosterId)
      .where(sql`${t.isVetoRepresentative}`),
  }),
);
