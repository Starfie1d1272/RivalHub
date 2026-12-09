import "server-only";

import { and, count, eq, gt, isNull, or } from "drizzle-orm";

import { db } from "@/db/client";
import { adminInvites, seasonAdminGrants } from "@/db/schema";
import { readMaintenanceProtocol } from "@/lib/maintenance/protocol";
import { readInstanceSettingsStatus } from "@/lib/settings/service";
import type { RegistrationConfig, StagePlan } from "@/types/season";

export type SeasonReadinessState = "complete" | "pending" | "manual";

export interface SeasonReadinessItem {
  key: "identity" | "registration" | "staff" | "email" | "backup";
  label: string;
  detail: string;
  state: SeasonReadinessState;
  /** Where an operator can close the gap; null when nothing is left to do. */
  href: string | null;
  actionLabel: string | null;
}

export interface SeasonReadiness {
  completed: number;
  total: number;
  items: SeasonReadinessItem[];
}

export interface SeasonReadinessSource {
  id: string;
  slug: string;
  name: string;
  stagePlan: StagePlan | null;
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  registrationConfig: RegistrationConfig | null;
}

/**
 * Derived on every render from current database and configuration facts. There
 * is no persisted checklist: a season that is already published or finished
 * simply no longer shows this panel.
 */
export async function readSeasonReadiness(season: SeasonReadinessSource): Promise<SeasonReadiness> {
  const now = new Date();
  const [[grants], [invites], status, maintenance] = await Promise.all([
    db
      .select({ value: count() })
      .from(seasonAdminGrants)
      .where(eq(seasonAdminGrants.seasonId, season.id)),
    db
      .select({ value: count() })
      .from(adminInvites)
      .where(
        and(
          eq(adminInvites.seasonId, season.id),
          eq(adminInvites.isActive, true),
          or(isNull(adminInvites.expiresAt), gt(adminInvites.expiresAt, now)),
        ),
      ),
    readInstanceSettingsStatus(),
    Promise.resolve(readMaintenanceProtocol()),
  ]);

  const items: SeasonReadinessItem[] = [
    identityItem(season),
    registrationItem(season),
    staffItem(grants?.value ?? 0, invites?.value ?? 0),
    emailItem(status),
    backupItem(maintenance),
  ];

  return {
    completed: items.filter((item) => item.state === "complete").length,
    total: items.length,
    items,
  };
}

function identityItem(season: SeasonReadinessSource): SeasonReadinessItem {
  const hasName = season.name.trim().length > 0;
  const hasFormat = (season.stagePlan?.length ?? 0) > 0;
  if (hasName && hasFormat) {
    return {
      key: "identity",
      label: "设置赛事名称与赛制",
      detail: "赛事名称与赛制阶段都已填写。",
      state: "complete",
      href: null,
      actionLabel: null,
    };
  }
  return {
    key: "identity",
    label: "设置赛事名称与赛制",
    detail: hasName ? "还没有配置赛制阶段，发布前至少需要一个阶段。" : "还没有填写赛事名称。",
    state: "pending",
    href: `/admin/${season.slug}/settings#${hasName ? "format" : "basic"}`,
    actionLabel: hasName ? "去配置赛制" : "去填写名称",
  };
}

function registrationItem(season: SeasonReadinessSource): SeasonReadinessItem {
  const hasWindow = Boolean(season.registrationOpensAt && season.registrationClosesAt);
  const hasRules = Object.keys(season.registrationConfig ?? {}).length > 0;
  if (hasWindow && hasRules) {
    return {
      key: "registration",
      label: "配置报名时间与赛事规则",
      detail: "报名开始与截止时间、赛事规则都已填写。",
      state: "complete",
      href: null,
      actionLabel: null,
    };
  }
  return {
    key: "registration",
    label: "配置报名时间与赛事规则",
    detail: hasWindow
      ? "报名规则还是空的，请确认地图池与资格要求。"
      : "还没有同时填写报名开始与截止时间。",
    state: "pending",
    href: `/admin/${season.slug}/settings#${hasWindow ? "registration" : "lifecycle"}`,
    actionLabel: hasWindow ? "去确认规则" : "去填写时间",
  };
}

function staffItem(grants: number, invites: number): SeasonReadinessItem {
  const invited = grants > 0 || invites > 0;
  return {
    key: "staff",
    label: "邀请赛事管理员与裁判",
    detail: invited
      ? `已有 ${grants} 位赛事管理员${invites > 0 ? `，另有 ${invites} 个有效邀请码待领取` : ""}。裁判工作由赛事管理员承担。`
      : "还没有邀请任何赛事管理员；裁判工作由赛事管理员承担。",
    state: invited ? "complete" : "pending",
    href: invited ? null : "/admin/invites",
    actionLabel: invited ? null : "去邀请",
  };
}

function emailItem(
  status: Awaited<ReturnType<typeof readInstanceSettingsStatus>>,
): SeasonReadinessItem {
  const result = status.tests.smtp;
  const label = "确认邮件服务已测通";
  if (!status.smtp.configured) {
    return {
      key: "email",
      label,
      detail: "还没有配置发信邮件，报名确认与找回密码邮件都发不出去。",
      state: "pending",
      href: "/admin/settings?tab=services",
      actionLabel: "去配置邮件",
    };
  }
  if (result?.lastTestStatus === "success") {
    return {
      key: "email",
      label,
      detail: "最近一次发信实测已通过。",
      state: "complete",
      href: null,
      actionLabel: null,
    };
  }
  return {
    key: "email",
    label,
    detail:
      result?.lastTestStatus === "failure"
        ? `最近一次发信实测未通过：${result.lastTestSummary ?? "请重新实测。"}`
        : "已配置发信邮件，但还没有成功实测过一次。",
    state: "pending",
    href: "/admin/settings?tab=services",
    actionLabel: "去实测邮件",
  };
}

function backupItem(maintenance: ReturnType<typeof readMaintenanceProtocol>): SeasonReadinessItem {
  const label = "确认数据备份已开启";
  if (!maintenance.available) {
    return {
      key: "backup",
      label,
      detail: "服务器还没有接入自动备份组件，无法确认备份状态。",
      state: "manual",
      href: "/admin/settings?tab=backup",
      actionLabel: "查看备份说明",
    };
  }
  const enabled = readBackupEnabled(maintenance.status?.backupPolicy);
  if (enabled === true) {
    return {
      key: "backup",
      label,
      detail: "服务器已按计划自动备份。",
      state: "complete",
      href: null,
      actionLabel: null,
    };
  }
  return {
    key: "backup",
    label,
    detail: enabled === false ? "自动备份目前是关闭的。" : "无法确认自动备份计划，请到备份页核对。",
    state: "pending",
    href: "/admin/settings?tab=backup",
    actionLabel: "去开启备份",
  };
}

/** The worker owns this shape; an unrecognised policy is reported as unknown. */
function readBackupEnabled(policy: unknown): boolean | null {
  if (!policy || typeof policy !== "object" || Array.isArray(policy)) return null;
  const record = policy as Record<string, unknown>;
  if (typeof record.enabled === "boolean") return record.enabled;
  if (typeof record.schedule === "string" && record.schedule.trim()) return true;
  return null;
}
