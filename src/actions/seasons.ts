"use server";
import { invalidateSeasonLiveSnapshots } from "@/lib/runtime/live-snapshots";

import { isReservedSeasonSlug } from "@/lib/seasons/slug";
import { writeAuditInTx } from "@/lib/audit/write";

import { revalidatePath } from "next/cache";
import { eq, count, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import {
  adminInviteClaims,
  adminInvites,
  captainVotes,
  seasonRegistrations,
  seasons,
  competitionEntries,
} from "@/db/schema";
import { ok, fail, type ActionResult } from "@/types/action";
import { AppError, ErrorCode, ERROR_MESSAGES } from "@/lib/errors";
import { actionError } from "@/lib/action-utils";
import { auditActorId, requireSuperAdmin } from "@/lib/auth/session";
import {
  normalizeRegistrationConfig,
  normalizeTeamRegistrationConfig,
} from "@/lib/seasons/compatibility";
import { assertSeasonConfirmationVersion } from "@/lib/seasons/confirmation";
import type { StagePlan, TeamRegistrationConfig } from "@/types/season";
import { validateCompetitionDefinition } from "@/lib/competition/definition";
import {
  assertSeasonHasNoHistoricalFacts,
  openSeasonRegistrationInTx,
  resolveConversionPolicyForPublish,
  transitionSeasonStatusInTx,
  unfreezeBuiltInCompetitiveContext,
} from "@/lib/seasons/lifecycle";
import {
  seasonFormSchema,
  seasonUpdatePayloadSchema,
  planSeasonCreate,
  planSeasonUpdate,
  type SeasonFormInput,
} from "@/lib/seasons/edit";
import {
  updatePublicAnnouncementTags,
  updatePublicSeasonInfoTag,
  updatePublicSeasonTags,
  updatePublicStatsTag,
} from "@/lib/revalidation";

export type { SeasonFormInput };

function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    if (path && !fieldErrors[path]) fieldErrors[path] = issue.message;
  }
  return fieldErrors;
}

function assertRunnableCustomDefinition(
  season: Pick<
    typeof seasons.$inferSelect,
    | "stagePlan"
    | "positions"
    | "registrationMode"
    | "registrationConfig"
    | "minTeamSize"
    | "maxTeamSize"
    | "starterCount"
  >,
): void {
  const issues = validateCompetitionDefinition({
    stagePlan: season.stagePlan as StagePlan,
    positions: season.positions,
    registrationMode: season.registrationMode,
    registrationConfig: normalizeRegistrationConfig(season.registrationConfig),
    minTeamSize: season.minTeamSize,
    maxTeamSize: season.maxTeamSize,
    starterCount: season.starterCount,
  });
  if (issues.length > 0) throw new AppError(ErrorCode.VALIDATION_FAILED, issues[0]!.message);
}

export async function createSeason(
  input: SeasonFormInput,
): Promise<ActionResult<{ seasonId: string; slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = seasonFormSchema.safeParse(input);
    if (!parsed.success) {
      return fail({
        code: ErrorCode.VALIDATION_FAILED,
        message: "赛季配置校验失败",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      });
    }

    const plan = planSeasonCreate(parsed.data);
    const season = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(seasons)
        .values({
          ...plan.set,
        })
        .returning({ id: seasons.id, slug: seasons.slug });
      if (!created) throw new AppError(ErrorCode.INTERNAL_ERROR, "赛季创建失败。");
      await writeAuditInTx(tx, {
        seasonId: created.id,
        action: "season.create",
        actorId: auditActorId(admin),
        targetId: created.id,
        meta: { slug: created.slug },
      });
      return created;
    });

    updatePublicSeasonTags(season.slug);
    revalidatePath("/admin");
    return ok({ seasonId: season.id, slug: season.slug });
  } catch (e) {
    return actionError("createSeason", e);
  }
}

export async function updateSeason(
  input: SeasonFormInput,
): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = seasonUpdatePayloadSchema.safeParse(input);
    if (!parsed.success) {
      return fail({
        code: ErrorCode.VALIDATION_FAILED,
        message: "赛季配置校验失败",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      });
    }

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(seasons)
        .where(eq(seasons.id, parsed.data.id))
        .for("update");
      if (!existing)
        throw new AppError(ErrorCode.SEASON_NOT_FOUND, ERROR_MESSAGES.SEASON_NOT_FOUND);
      const { template, set } = planSeasonUpdate(existing, parsed.data);
      await tx.update(seasons).set(set).where(eq(seasons.id, existing.id));
      const nextSlug = set.slug ?? existing.slug;
      const metadataOnly = ![
        "registrationMode",
        "hasCaptainVoting",
        "hasDraft",
        "hasCommunityAwards",
        "minTeamSize",
        "maxTeamSize",
        "starterCount",
        "positions",
        "stagePlan",
        "registrationConfig",
        "teamRegistrationConfig",
        "affiliationRules",
      ].some((key) => key in set);
      await writeAuditInTx(tx, {
        seasonId: existing.id,
        action: "season.update",
        actorId: auditActorId(admin),
        targetId: existing.id,
        meta: { slug: nextSlug, template, metadataOnly },
      });
      return {
        id: existing.id,
        oldSlug: existing.slug,
        slug: nextSlug,
        publicMetadataChanged:
          existing.status !== "draft" &&
          ((set.name !== undefined && set.name !== existing.name) ||
            (set.slug !== undefined && set.slug !== existing.slug)),
      };
    });

    updatePublicSeasonTags(updated.oldSlug);
    if (updated.slug !== updated.oldSlug) updatePublicSeasonTags(updated.slug);
    if (updated.publicMetadataChanged) {
      updatePublicStatsTag("season_or_other", { seasonId: updated.id });
      updatePublicAnnouncementTags(updated.id);
      updatePublicSeasonInfoTag(updated.id);
    }
    revalidatePath("/admin");
    revalidatePath("/");
    revalidatePath("/seasons");
    revalidatePath(`/admin/${updated.oldSlug}/settings`);
    revalidatePath(`/${updated.oldSlug}`);
    if (updated.slug !== updated.oldSlug) {
      revalidatePath(`/admin/${updated.slug}/settings`);
      revalidatePath(`/${updated.slug}`);
    }
    return ok({ slug: updated.slug });
  } catch (e) {
    return actionError("updateSeason", e);
  }
}

const seasonConfirmationSchema = z.object({
  seasonId: z.guid(),
  expectedVersion: z.string().regex(/^[a-f0-9]{64}$/),
});

export async function publishSeason(
  input: z.infer<typeof seasonConfirmationSchema>,
): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = seasonConfirmationSchema.safeParse(input);
    if (!parsed.success)
      return fail({
        code: ErrorCode.VALIDATION_FAILED,
        message: "请刷新后重新核对已保存的赛事配置。",
      });
    const { seasonId, expectedVersion } = parsed.data;
    const season = await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(seasons)
        .where(eq(seasons.id, seasonId))
        .for("update");
      if (!locked) throw new AppError(ErrorCode.SEASON_NOT_FOUND, ERROR_MESSAGES.SEASON_NOT_FOUND);
      assertSeasonConfirmationVersion(locked, expectedVersion);
      if (locked.status !== "draft")
        throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "只有 draft 状态可发布");
      if (isReservedSeasonSlug(locked.slug))
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          "赛事 slug 与平台保留路由冲突，请先修正 draft 定义。",
        );
      if (locked.competitionTemplate === "custom") assertRunnableCustomDefinition(locked);

      const config = normalizeTeamRegistrationConfig(locked.teamRegistrationConfig);
      let nextTeamRegistrationConfig: TeamRegistrationConfig | null =
        locked.teamRegistrationConfig as TeamRegistrationConfig | null;

      if (config.requireCompetitiveProfile) {
        const platform = config.competitiveProfile?.platform ?? "perfect_world";
        if (platform === "perfect_world") {
          const resolvedPolicy = await resolveConversionPolicyForPublish(
            tx,
            platform,
            config.competitiveProfile?.conversionPolicyId,
            config.competitiveProfile?.conversionPolicyVersion,
          );
          nextTeamRegistrationConfig = {
            ...config,
            competitiveProfile: {
              platform,
              currentSeasonKey: config.competitiveProfile?.currentSeasonKey ?? "",
              previousSeasonKey: config.competitiveProfile?.previousSeasonKey ?? "",
              rankOrder: config.competitiveProfile?.rankOrder ?? [],
              ...config.competitiveProfile,
              conversionPolicyId: resolvedPolicy.id,
              conversionPolicyVersion: resolvedPolicy.version,
            },
          };
        }
      }

      await tx
        .update(seasons)
        .set({
          status: "registration",
          ...(nextTeamRegistrationConfig
            ? { teamRegistrationConfig: nextTeamRegistrationConfig }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(seasons.id, seasonId));
      await writeAuditInTx(tx, {
        seasonId,
        action: "season.publish",
        actorId: auditActorId(admin),
        targetId: seasonId,
        meta: {
          slug: locked.slug,
          from: "draft",
          to: "registration",
          registrationSchedule: locked.registrationOpensAt
            ? locked.registrationOpensAt.toISOString()
            : null,
          conversionPolicyVersion:
            nextTeamRegistrationConfig?.competitiveProfile?.conversionPolicyVersion ?? null,
        },
      });
      return locked;
    });

    updatePublicSeasonTags(season.slug, seasonId, { statistics: { seasonId } });
    updatePublicAnnouncementTags(seasonId);
    updatePublicSeasonInfoTag(seasonId);
    revalidatePath("/admin");
    revalidatePath(`/admin/${season.slug}/settings`);
    revalidatePath(`/${season.slug}`);
    revalidatePath("/seasons");
    return ok({ slug: season.slug });
  } catch (e) {
    return actionError("publishSeason", e);
  }
}

const openRegistrationConfirmationSchema = seasonConfirmationSchema.extend({
  mode: z.enum(["immediate", "early_force"]),
});

/** Explicit operator action for a published event; future schedules require an explicit early force. */
export async function openSeasonRegistration(
  input: z.infer<typeof openRegistrationConfirmationSchema>,
): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const parsed = openRegistrationConfirmationSchema.safeParse(input);
    if (!parsed.success)
      return fail({ code: ErrorCode.VALIDATION_FAILED, message: "请刷新后重新核对报名开放设置。" });
    const { seasonId, expectedVersion, mode } = parsed.data;
    const result = await db.transaction((tx) =>
      openSeasonRegistrationInTx(tx, {
        seasonId,
        expectedVersion,
        actorId: auditActorId(admin),
        mode: mode === "early_force" ? "explicit_early_force" : "explicit_immediate",
      }),
    );
    if (!result.opened)
      throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "报名已开放，或尚未满足开放条件。");
    updatePublicSeasonTags(result.slug);
    revalidatePath("/admin");
    revalidatePath(`/admin/${result.slug}/settings`);
    revalidatePath(`/${result.slug}`);
    revalidatePath(`/${result.slug}/register`);
    revalidatePath("/seasons");
    return ok({ slug: result.slug });
  } catch (e) {
    return actionError("openSeasonRegistration", e);
  }
}

export async function deleteSeason(seasonId: string): Promise<ActionResult<void>> {
  try {
    const admin = await requireSuperAdmin();
    const deleted = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM seasons WHERE id = ${seasonId} FOR UPDATE`);
      const season = await tx.query.seasons.findFirst({ where: eq(seasons.id, seasonId) });
      if (!season) throw new AppError(ErrorCode.SEASON_NOT_FOUND, ERROR_MESSAGES.SEASON_NOT_FOUND);
      if (season.status !== "draft")
        throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "只有 draft 状态可删除");
      await assertSeasonHasNoHistoricalFacts(tx, seasonId);
      const [usedInvite] = await tx
        .select({ id: adminInvites.id })
        .from(adminInvites)
        .innerJoin(adminInviteClaims, eq(adminInviteClaims.inviteId, adminInvites.id))
        .where(eq(adminInvites.seasonId, seasonId))
        .limit(1);
      if (usedInvite)
        throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "该赛季已有管理员授权记录，不能删除。");
      await tx.delete(adminInvites).where(eq(adminInvites.seasonId, seasonId));
      await tx.delete(seasons).where(eq(seasons.id, seasonId));
      await writeAuditInTx(tx, {
        seasonId: null,
        action: "season.deleted",
        actorId: auditActorId(admin),
        targetId: seasonId,
        meta: { slug: season.slug },
      });
      return { slug: season.slug };
    });

    updatePublicSeasonTags(deleted.slug);
    updatePublicAnnouncementTags(seasonId);
    updatePublicSeasonInfoTag(seasonId);
    revalidatePath("/admin");
    return ok(undefined);
  } catch (e) {
    return actionError("deleteSeason", e);
  }
}

/**
 * 撤回赛季发布：registration → draft。仅当赛季没有产生任何报名、队伍或比赛
 * 事实时允许；built-in 赛事同时解除报名开放时冻结的竞技档案上下文，下一次
 * 实际开放报名会从平台赛季目录重新解析。
 */
export async function revertSeasonToDraft(
  seasonId: string,
): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const season = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM seasons WHERE id = ${seasonId} FOR UPDATE`);
      const locked = await tx.query.seasons.findFirst({ where: eq(seasons.id, seasonId) });
      if (!locked) throw new AppError(ErrorCode.SEASON_NOT_FOUND, ERROR_MESSAGES.SEASON_NOT_FOUND);
      if (locked.status !== "registration") {
        throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "只有 registration 状态可撤回至草稿");
      }
      await assertSeasonHasNoHistoricalFacts(
        tx,
        seasonId,
        "该赛季已经产生报名、队伍或赛程事实，不能撤回至草稿。",
      );
      invalidateSeasonLiveSnapshots(seasonId);
      const teamRegistrationConfig = unfreezeBuiltInCompetitiveContext(locked);
      await tx
        .update(seasons)
        .set({
          status: "draft",
          registrationOpenedAt: null,
          ...(teamRegistrationConfig ? { teamRegistrationConfig } : {}),
          updatedAt: new Date(),
        })
        .where(eq(seasons.id, seasonId));
      await writeAuditInTx(tx, {
        seasonId,
        action: "season.revert_to_draft",
        actorId: auditActorId(admin),
        targetId: seasonId,
        meta: {
          slug: locked.slug,
          from: "registration",
          to: "draft",
          competitiveContextUnfrozen: teamRegistrationConfig !== null,
        },
      });
      return locked;
    });

    updatePublicSeasonTags(season.slug, seasonId, { statistics: { seasonId } });
    updatePublicAnnouncementTags(seasonId);
    updatePublicSeasonInfoTag(seasonId);
    revalidatePath("/admin");
    revalidatePath(`/admin/${season.slug}/settings`);
    revalidatePath(`/${season.slug}`);
    return ok({ slug: season.slug });
  } catch (e) {
    return actionError("revertSeasonToDraft", e);
  }
}

/** 撤回队长确认：voting → registration（清空投票记录） */
export async function revertSeasonToRegistration(
  seasonId: string,
): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const season = await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(seasons)
        .where(eq(seasons.id, seasonId))
        .for("update");
      if (!locked) throw new AppError(ErrorCode.SEASON_NOT_FOUND, ERROR_MESSAGES.SEASON_NOT_FOUND);
      if (locked.status !== "voting") {
        throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "只有 voting 状态可撤回至报名");
      }
      const [existingTeamCount] = await tx
        .select({ count: count() })
        .from(competitionEntries)
        .where(eq(competitionEntries.competitionId, seasonId));
      if (Number(existingTeamCount?.count ?? 0) > 0) {
        throw new AppError(ErrorCode.SEASON_INVALID_STATUS, "已生成队伍，不能撤回至报名");
      }
      const regIds = tx
        .select({ id: seasonRegistrations.id })
        .from(seasonRegistrations)
        .where(eq(seasonRegistrations.seasonId, seasonId));
      await tx.delete(captainVotes).where(inArray(captainVotes.voterRegistrationId, regIds));
      await tx
        .update(seasons)
        .set({
          status: "registration",
          updatedAt: new Date(),
        })
        .where(eq(seasons.id, seasonId));

      await writeAuditInTx(tx, {
        seasonId,
        action: "season.revert_to_registration",
        actorId: auditActorId(admin),
        targetId: seasonId,
        meta: { slug: locked.slug, from: "voting", to: "registration" },
      });
      return locked;
    });

    updatePublicSeasonTags(season.slug);
    revalidatePath("/admin");
    revalidatePath(`/admin/${season.slug}/settings`);
    revalidatePath(`/${season.slug}`);
    return ok({ slug: season.slug });
  } catch (e) {
    return actionError("revertSeasonToRegistration", e);
  }
}

/** 手动结束赛季：playing → finished（管理员 fallback） */
export async function forceFinishSeason(seasonId: string): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const season = await db.transaction((tx) =>
      transitionSeasonStatusInTx(tx, {
        seasonId,
        from: "playing",
        to: "finished",
        action: "season.force_finish",
        actorId: auditActorId(admin),
        failureMessage: "只有 playing 状态可手动结束",
      }),
    );

    updatePublicSeasonTags(season.slug);
    revalidatePath("/admin");
    revalidatePath(`/admin/${season.slug}/settings`);
    revalidatePath(`/${season.slug}`);
    return ok({ slug: season.slug });
  } catch (e) {
    return actionError("forceFinishSeason", e);
  }
}

/** 归档赛季：finished → archived */
export async function archiveSeason(seasonId: string): Promise<ActionResult<{ slug: string }>> {
  try {
    const admin = await requireSuperAdmin();
    const season = await db.transaction((tx) =>
      transitionSeasonStatusInTx(tx, {
        seasonId,
        from: "finished",
        to: "archived",
        action: "season.archive",
        actorId: auditActorId(admin),
        failureMessage: "只有 finished 状态可归档",
      }),
    );

    updatePublicSeasonTags(season.slug);
    revalidatePath("/admin");
    revalidatePath(`/admin/${season.slug}/settings`);
    revalidatePath(`/${season.slug}`);
    return ok({ slug: season.slug });
  } catch (e) {
    return actionError("archiveSeason", e);
  }
}
