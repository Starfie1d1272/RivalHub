import "server-only";

import { sql } from "drizzle-orm";

import { db } from "@/db/client";
import type { MaintenanceAdminView } from "@/lib/maintenance/admin-view";

import type { InstanceSettingsStatus } from "./service";

export type HealthTone = "success" | "warn" | "danger" | "neutral";

export interface HealthLight {
  key: "site" | "database" | "email" | "backup" | "release";
  label: string;
  tone: HealthTone;
  summary: string;
  action: { label: string; href: string } | null;
}

async function databaseReachable(): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}

function siteLight(maintenance: MaintenanceAdminView): HealthLight {
  if (maintenance.notice?.active) {
    return {
      key: "site",
      label: "网站运行",
      tone: "warn",
      summary: maintenance.notice.message ?? "网站正在执行维护操作。",
      action: null,
    };
  }
  return {
    key: "site",
    label: "网站运行",
    tone: "success",
    summary: "网站正在正常对外提供服务。",
    action: null,
  };
}

function databaseLight(reachable: boolean): HealthLight {
  return {
    key: "database",
    label: "数据库",
    tone: reachable ? "success" : "danger",
    summary: reachable ? "数据库连接正常。" : "数据库暂时无法连接，网站可能无法保存数据。",
    action: null,
  };
}

function emailLight(status: InstanceSettingsStatus): HealthLight {
  if (!status.smtp.configured) {
    return {
      key: "email",
      label: "邮件服务",
      tone: "danger",
      summary: "还没有配置发信邮件，报名确认、找回密码等邮件都发不出去。",
      action: { label: "去配置邮件", href: "/admin/settings?tab=services" },
    };
  }
  const result = status.tests.smtp;
  if (result?.lastTestStatus === "success") {
    return {
      key: "email",
      label: "邮件服务",
      tone: "success",
      summary: "发信邮件已配置，并且最近一次实测通过。",
      action: null,
    };
  }
  return {
    key: "email",
    label: "邮件服务",
    tone: "warn",
    summary:
      result?.lastTestStatus === "failure"
        ? `最近一次发信实测未通过：${result.lastTestSummary ?? "请重新实测。"}`
        : "发信邮件已配置，但还没有成功实测过一次。",
    action: { label: "去实测邮件", href: "/admin/settings?tab=services" },
  };
}

function backupLight(maintenance: MaintenanceAdminView): HealthLight {
  if (!maintenance.available) {
    return {
      key: "backup",
      label: "数据备份",
      tone: "warn",
      summary: "服务器还没有接入自动备份组件，数据只保存在当前服务器上。",
      action: { label: "查看备份说明", href: "/admin/settings?tab=backup" },
    };
  }
  if (maintenance.backupPolicy.enabled === false) {
    return {
      key: "backup",
      label: "数据备份",
      tone: "warn",
      summary: "自动备份目前是关闭的。",
      action: { label: "去开启备份", href: "/admin/settings?tab=backup" },
    };
  }
  if (maintenance.lastBackup?.ok === false) {
    return {
      key: "backup",
      label: "数据备份",
      tone: "danger",
      summary: maintenance.lastBackup.summary ?? "最近一次备份没有成功。",
      action: { label: "查看备份详情", href: "/admin/settings?tab=backup" },
    };
  }
  return {
    key: "backup",
    label: "数据备份",
    tone: "success",
    summary: "自动备份已开启。",
    action: null,
  };
}

function releaseLight(maintenance: MaintenanceAdminView): HealthLight {
  const { release } = maintenance;
  if (!release.manifestConfigured) {
    return {
      key: "release",
      label: "版本更新",
      tone: "neutral",
      summary: "没有配置版本检查来源，无法自动获知新版本。",
      action: { label: "查看更新说明", href: "/admin/settings?tab=backup" },
    };
  }
  // The manifest call only runs on the backup tab, so this card never claims a
  // result it did not read.
  if (!release.manifestChecked) {
    return {
      key: "release",
      label: "版本更新",
      tone: "neutral",
      summary: "最新版本信息在「备份与更新」中检查。",
      action: { label: "查看更新", href: "/admin/settings?tab=backup" },
    };
  }
  if (release.upgradeAvailable === false) {
    return {
      key: "release",
      label: "版本更新",
      tone: "success",
      summary: `当前版本 ${release.currentTag ?? "未知"} 已是最新。`,
      action: null,
    };
  }
  return {
    key: "release",
    label: "版本更新",
    tone: "warn",
    summary: `有新版本 ${release.latestTag} 可用。`,
    action: { label: "查看更新", href: "/admin/settings?tab=backup" },
  };
}

/** Plain-language status cards; every row is derived, never stored. */
export async function readSettingsHealthLights(
  status: InstanceSettingsStatus,
  maintenance: MaintenanceAdminView,
): Promise<HealthLight[]> {
  return [
    siteLight(maintenance),
    databaseLight(await databaseReachable()),
    emailLight(status),
    backupLight(maintenance),
    releaseLight(maintenance),
  ];
}
