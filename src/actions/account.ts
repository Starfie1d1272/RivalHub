"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { authCredentials, users } from "@/db/schema";
import { beginAuthentication, readApplicationSession } from "@/lib/auth/session-registry";
import { admitAuthEmail, admitAuthRequest } from "@/lib/auth/admission";
import { authenticationError } from "@/lib/auth/action-error";
import {
  lockCredentialOwnerInTx,
  readCredentialByEmail,
  updateCredentialPasswordInTx,
} from "@/lib/auth/credentials";
import { lockAuthEmail } from "@/lib/auth/email-tokens";
import { hashNewPassword, verifyPassword } from "@/lib/auth/password";
import { clearUserSessionCookie, requireAuth, requireCredentialSession } from "@/lib/auth/session";
import { ok, fail, type ActionResult } from "@/types/action";
import { failValidation, actionError, isPgUniqueViolation } from "@/lib/action-utils";
import { AppError, ErrorCode } from "@/lib/errors";
import { isPasswordPolicySatisfied, PASSWORD_POLICY_MESSAGE } from "@/lib/config/auth-config";
import { isHttpUrl } from "@/lib/external-url";
import {
  normalizePlayerDeclaredProfile,
  playerDeclaredProfileSchema,
} from "@/lib/player-declared-profile";
import {
  updatePublicPlayerTag,
  updatePublicStatsPlayerNames,
  updatePublicStatsTag,
} from "@/lib/revalidation";
import {
  changePrimarySteam64InTx,
  assertSteam64Available,
  findSteam64Conflict,
} from "@/lib/identity/gameplay-steam";
import {
  getSteamProfileForPrimary,
  lookupAndCacheSteamProfile,
  upsertSteamProfile,
  type SteamProfileLookupResult,
} from "@/lib/steam-profiles";

export async function changeUserPassword(
  oldPassword: string,
  newPassword: string,
): Promise<ActionResult<void>> {
  if (typeof oldPassword !== "string" || !oldPassword) return failValidation("请输入原密码");
  if (typeof newPassword !== "string" || !isPasswordPolicySatisfied(newPassword))
    return failValidation(PASSWORD_POLICY_MESSAGE);
  if (oldPassword === newPassword) return failValidation("新密码不能与原密码相同");

  try {
    await admitAuthRequest();
    const startedAt = await beginAuthentication(db);
    const session = await requireCredentialSession();
    const [lookup] = await db
      .select({ email: authCredentials.email })
      .from(authCredentials)
      .where(eq(authCredentials.id, session.credentialId));
    if (!lookup) throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
    admitAuthEmail(lookup.email);
    const hash = await hashNewPassword(newPassword);
    await db.transaction(async (tx) => {
      await lockAuthEmail(tx, lookup.email);
      const credential = await readCredentialByEmail(tx, lookup.email);
      if (
        credential?.id !== session.credentialId ||
        credential.status !== "active" ||
        !credential.emailConfirmedAt ||
        !credential.passwordHash
      )
        throw new AppError(ErrorCode.UNAUTHORIZED, "登录方式不可用。");
      const userId = await lockCredentialOwnerInTx(tx, credential, startedAt);
      if (
        userId !== session.userId ||
        !(await readApplicationSession(tx, session.sessionId, session.userId))
      )
        throw new AppError(ErrorCode.UNAUTHORIZED, "请重新登录后再修改密码。");
      if (!(await verifyPassword(oldPassword, credential.passwordHash)))
        throw new AppError(ErrorCode.UNAUTHORIZED, "原密码错误。");
      await updateCredentialPasswordInTx(tx, credential, hash, userId, "user.change_password");
    });
  } catch (error) {
    return authenticationError("changeUserPassword", error);
  }
  try {
    await clearUserSessionCookie();
  } catch (error) {
    authenticationError("changeUserPassword", error, "after_commit");
  }
  return ok(undefined);
}

export interface ProfileInput {
  displayName: string;
  perfectName: string;
  steam64: string;
  qq: string;
  liveStreamUrl?: string;
  gameplayStyle?: string | null;
  competitionHistory?: string | null;
}

/** 更新个人信息（跨赛季字段） */
export async function updateProfile(input: ProfileInput): Promise<ActionResult<void>> {
  const displayName = input.displayName.trim();
  if (displayName.length < 2) return failValidation("昵称至少 2 个字符");
  if (displayName.length > 20) return failValidation("昵称最多 20 个字符");

  const perfectName = input.perfectName.trim();
  if (perfectName && perfectName.length > 40) return failValidation("完美平台昵称最多 40 个字符");

  const steam64 = input.steam64.trim();
  if (steam64 && !/^\d{17}$/.test(steam64))
    return failValidation("Steam64 ID 格式不正确（应为 17 位数字）");

  const qq = input.qq.trim();
  if (qq && !/^\d{5,12}$/.test(qq)) return failValidation("QQ 号格式不正确");
  const liveStreamUrl = input.liveStreamUrl?.trim() ?? "";
  if (liveStreamUrl && !isHttpUrl(liveStreamUrl))
    return failValidation("直播间链接必须是合法的 http 或 https URL");

  const declaredProfile = playerDeclaredProfileSchema.safeParse({
    gameplayStyle: input.gameplayStyle ?? "",
    competitionHistory: input.competitionHistory ?? "",
  });
  if (!declaredProfile.success) {
    return failValidation(declaredProfile.error.issues[0]?.message ?? "选手自述格式不正确");
  }
  const normalizedDeclaredProfile = normalizePlayerDeclaredProfile(declaredProfile.data);
  const declaredProfileUpdate = {
    ...(input.gameplayStyle !== undefined
      ? { gameplayStyle: normalizedDeclaredProfile.gameplayStyle }
      : {}),
    ...(input.competitionHistory !== undefined
      ? { competitionHistory: normalizedDeclaredProfile.competitionHistory }
      : {}),
  };

  try {
    const session = await requireAuth();

    const currentUser = await db.query.users.findFirst({ where: eq(users.id, session.userId) });
    if (!currentUser) return failValidation("用户资料不存在");

    const nextSteam64 = steam64 || null;
    let profile = null;
    if (nextSteam64) {
      await assertSteam64Available(db, nextSteam64, session.userId);
      profile = await getSteamProfileForPrimary(db, currentUser.steam64, nextSteam64);
    }

    const identity = await db.transaction(async (tx) => {
      const identity = await changePrimarySteam64InTx(tx, {
        userId: session.userId,
        nextSteam64,
        actorId: session.userId,
      });
      if (profile) await upsertSteamProfile(tx, profile);
      await tx
        .update(users)
        .set({
          displayName,
          perfectName: perfectName || null,
          qq: qq || null,
          liveStreamUrl: liveStreamUrl || null,
          ...declaredProfileUpdate,
          updatedAt: new Date(),
        })
        .where(eq(users.id, session.userId));
      return identity;
    });

    if (identity.previousSteam64 !== identity.steam64) updatePublicStatsTag("identity", "all");
    updatePublicPlayerTag(session.userId);
    updatePublicStatsPlayerNames();
    revalidatePath("/settings");
    return ok(undefined);
  } catch (e) {
    if (
      isPgUniqueViolation(e, [
        "users_active_steam64_unique",
        "user_gameplay_steam_ids_active_steam64_unique",
      ])
    ) {
      return fail({
        code: ErrorCode.STEAM_PROFILE_CONFLICT,
        message: "该 Steam64 ID 已关联其他账户，请联系管理员处理。",
      });
    }
    return actionError("updateProfile", e);
  }
}

/** 查询并缓存一份官方 Steam 资料；只返回用户可安全看到的投影。 */
export async function lookupSteamProfile(
  steam64Input: string,
): Promise<ActionResult<SteamProfileLookupResult>> {
  const steam64 = steam64Input.trim();
  if (!/^\d{17}$/.test(steam64)) return failValidation("Steam64 ID 格式不正确（应为 17 位数字）");

  try {
    const session = await requireAuth();
    if (await findSteam64Conflict(db, steam64, session.userId)) {
      return ok({ status: "conflict" });
    }
    const { result, changed } = await lookupAndCacheSteamProfile(db, steam64);
    if (changed) {
      const owners = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.steam64, steam64));
      for (const owner of owners) updatePublicPlayerTag(owner.id);
      if (owners.length) updatePublicStatsPlayerNames();
    }
    return ok(result);
  } catch (e) {
    return actionError("lookupSteamProfile", e);
  }
}
