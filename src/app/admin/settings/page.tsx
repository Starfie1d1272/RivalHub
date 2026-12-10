import type { Metadata } from "next";
import { eq } from "drizzle-orm";

import { db } from "@/db/client";
import { steamProfiles, users, type InstanceServiceTestResult } from "@/db/schema";
import { resolveAdminPageAccess } from "@/lib/auth/admin-access";
import { requireSuperAdmin } from "@/lib/auth/session";
import { getDisplayName } from "@/lib/identity/display-name";
import {
  readLatestReleaseView,
  readMaintenanceAdminView,
  type ReleaseView,
} from "@/lib/maintenance/admin-view";
import { publicApiEnabled } from "@/lib/public-api/instance";
import { getSchedulerHealthView } from "@/lib/scheduler/admin";
import { serviceHealth } from "@/lib/service-health/contract";
import { readSettingsHealthLights } from "@/lib/settings/health";
import { readInstanceLogoPath, readInstanceSettingsStatus } from "@/lib/settings/service";
import { getTelemetryAnalysis } from "@/lib/telemetry/dashboard";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { AdvancedDiagnostics } from "@/components/admin/settings/AdvancedDiagnostics";
import {
  BackupUpdateTab,
  type BackupReleaseView,
} from "@/components/admin/settings/BackupUpdateTab";
import {
  ExternalServicesTab,
  type EcosystemCardView,
  type ServiceTestView,
} from "@/components/admin/settings/ExternalServicesTab";
import { OverviewSiteTab } from "@/components/admin/settings/OverviewSiteTab";
import { SystemSettingsTabs } from "@/components/admin/settings/SystemSettingsTabs";
import { PageHeader, PageLayout } from "@/components/rivalhub";

export const metadata: Metadata = {
  title: "系统管理",
};

const DOCS_BASE = "https://github.com/Starfie1d1272/RivalHub/blob/main/docs";
const ECOSYSTEM_GUIDE = `${DOCS_BASE}/guides/external-services.md#mizar-与-dak-生态集成`;

const TABS = ["overview", "services", "backup", "diagnostics"] as const;
type TabValue = (typeof TABS)[number];

function resolveTab(value: string | string[] | undefined): TabValue {
  const candidate = Array.isArray(value) ? value[0] : value;
  return TABS.includes(candidate as TabValue) ? (candidate as TabValue) : "overview";
}

function testView(result: InstanceServiceTestResult | undefined): ServiceTestView {
  return {
    lastTestedAt: result?.lastTestedAt ?? null,
    status: result?.lastTestStatus ?? "unknown",
    summary: result?.lastTestSummary ?? null,
  };
}

function currentHealth(
  telemetry: Parameters<typeof serviceHealth>[0],
  jobs: Parameters<typeof serviceHealth>[1],
) {
  return serviceHealth(telemetry, jobs, Date.now());
}

function ecosystemCards(): EcosystemCardView[] {
  return [
    {
      key: "mizar",
      title: "Mizar 实时雷达与制播",
      description:
        "配套的制播客户端。下载安装后由它发起配对，授权在比赛执行页的「Mizar 连接授权」中管理。",
      statusLabel: "配对接口在线",
      tone: "success",
      entries: [
        { label: "Mizar 仓库", href: "https://github.com/Starfie1d1272/Mizar" },
        { label: "下载最新版", href: "https://github.com/Starfie1d1272/Mizar/releases/latest" },
      ],
      docHref: ECOSYSTEM_GUIDE,
      docLabel: "查看使用文档",
    },
    {
      key: "dak",
      title: "DAK Demo 导入",
      description:
        "配套的 Demo 分析工具。下载安装后由它发起配对并上传对局证据，原始 Research ZIP 会保留用于复核。",
      statusLabel: "配对接口在线",
      tone: "success",
      entries: [
        { label: "DAK 仓库", href: "https://github.com/Starfie1d1272/cs2-demo-analysis-kit" },
        {
          label: "下载最新版",
          href: "https://github.com/Starfie1d1272/cs2-demo-analysis-kit/releases/latest",
        },
      ],
      docHref: ECOSYSTEM_GUIDE,
      docLabel: "查看使用文档",
    },
    {
      key: "public-api",
      title: "Public Data API",
      description: "对外公开的只读数据接口，第三方可以据此读取赛事目录、赛果与统计。",
      statusLabel: publicApiEnabled() ? "已开放" : "已关闭",
      tone: publicApiEnabled() ? "success" : "neutral",
      entries: [
        { label: "接口入口", href: "/api/public/v1" },
        { label: "OpenAPI 描述", href: "/api/public/v1/openapi.json" },
        { label: "llms.txt", href: "/llms.txt" },
      ],
      docHref: `${DOCS_BASE}/architecture.md#public-data-api-v1`,
      docLabel: "查看文档",
    },
  ];
}

function toBackupReleaseView(release: ReleaseView): BackupReleaseView {
  return {
    currentTag: release.currentTag,
    manifestConfigured: release.manifestConfigured,
    manifestChecked: release.manifestChecked,
    latestTag: release.latestTag,
    latestImage: release.latestImage,
    upgradeAvailable: release.upgradeAvailable,
    autoUpgradeAllowed: release.eligibility?.autoUpgradeAllowed ?? false,
    autoUpgradeBlockReason: release.eligibility?.autoUpgradeBlockReason ?? null,
    upgradeNotice: release.eligibility?.upgradeNotice ?? null,
  };
}

// The page waits on request-scoped cookies and the selected tab.
export const instant = false;

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const admin = await resolveAdminPageAccess(requireSuperAdmin);
  if (!admin) return <AdminAccessDenied />;

  const params = await searchParams;
  const tab = resolveTab(params.tab);

  const [[adminUser], status, maintenance, logoUrl, schedulerHealth, telemetry] = await Promise.all(
    [
      db
        .select({
          personaName: steamProfiles.personaName,
          displayName: users.displayName,
          perfectName: users.perfectName,
          email: users.email,
        })
        .from(users)
        .leftJoin(steamProfiles, eq(steamProfiles.steam64, users.steam64))
        .where(eq(users.id, admin.userId))
        .limit(1),
      readInstanceSettingsStatus(),
      // Remote release checks stream independently inside the backup tab so
      // switching tabs never blocks on GitHub or mirror network latency.
      readMaintenanceAdminView(process.env, { includeLatestRelease: false }),
      readInstanceLogoPath(),
      getSchedulerHealthView().catch(() => null),
      getTelemetryAnalysis({ hours: "24" }).catch(() => ({ status: "unavailable" as const })),
    ],
  );

  const adminDisplayName = adminUser ? getDisplayName(adminUser) : admin.email;
  const health = await readSettingsHealthLights(status, maintenance);
  const releasePromise =
    tab === "backup" ? readLatestReleaseView(process.env).then(toBackupReleaseView) : undefined;

  return (
    <PageLayout variant="standard" className="space-y-8">
      <PageHeader title="系统管理" description={`当前登录：${adminDisplayName}`} />

      <SystemSettingsTabs
        defaultTab={tab}
        tabs={[
          {
            value: "overview",
            label: "概览与网站",
            content: (
              <OverviewSiteTab
                health={health}
                brand={{
                  name: status.brand.name ?? "",
                  shortName: status.brand.shortName ?? "",
                  description: status.brand.description ?? "",
                  logoUrl,
                  managedByEnv: status.brand.managedByEnv,
                }}
                publicRegistrationEnabled={status.publicRegistrationEnabled}
                smtpConfigured={status.smtp.configured}
                smtpTested={status.tests.smtp?.lastTestStatus === "success"}
              />
            ),
          },
          {
            value: "services",
            label: "外部服务",
            content: (
              <ExternalServicesTab
                smtp={{
                  managedByEnv: status.smtp.managedByEnv,
                  configured: status.smtp.configured,
                  host: status.smtp.host,
                  port: status.smtp.port,
                  secure: status.smtp.secure,
                  user: status.smtp.user,
                  from: status.smtp.from,
                  hasSecret: status.smtp.pass.configured,
                  test: testView(status.tests.smtp),
                }}
                steam={{
                  managedByEnv: status.steam.managedByEnv,
                  hasSecret: status.steam.apiKey.configured,
                  test: testView(status.tests.steam),
                }}
                ocr={{
                  managedByEnv: status.ocr.managedByEnv,
                  provider: status.ocr.provider,
                  apiUrl: status.ocr.apiUrl,
                  model: status.ocr.model,
                  hasSecret: status.ocr.apiKey.configured,
                  test: testView(status.tests.ocr),
                }}
                turnstile={{
                  managedByEnv: status.turnstile.managedByEnv,
                  siteKey: status.turnstile.siteKey,
                  hasSecret: status.turnstile.secretKey.configured,
                  test: testView(status.tests.turnstile),
                }}
                ecosystem={ecosystemCards()}
              />
            ),
          },
          {
            value: "backup",
            label: "备份与更新",
            content: (
              <BackupUpdateTab
                available={maintenance.available}
                unavailableReason={maintenance.unavailableReason}
                notice={maintenance.notice}
                heartbeatAt={maintenance.heartbeatAt}
                ageKeyFingerprint={maintenance.ageKeyFingerprint}
                backupPolicy={maintenance.backupPolicy}
                lastBackup={maintenance.lastBackup}
                upgradePolicy={maintenance.upgradePolicy}
                downloads={maintenance.downloads}
                readiness={maintenance.readiness}
                release={toBackupReleaseView(maintenance.release)}
                releasePromise={releasePromise}
                estimatedR2Bytes={maintenance.estimatedR2Bytes}
              />
            ),
          },
          {
            value: "diagnostics",
            label: "高级诊断",
            content: (
              <AdvancedDiagnostics
                healthItems={currentHealth(telemetry, schedulerHealth)}
                schedulerHealth={schedulerHealth}
              />
            ),
          },
        ]}
      />
    </PageLayout>
  );
}
