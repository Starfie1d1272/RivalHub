import { Suspense } from "react";
import { ContentReady } from "@/components/telemetry/ContentReady";
import Link from "next/link";
import { listAdminSeasonDirectory } from "@/lib/admin/season-context";
import { requireAdmin } from "@/lib/auth/session";
import { resolveAdminPageAccess } from "@/lib/auth/admin-access";
import {
  SEASON_LIFECYCLE_GROUPS,
  groupSeasonsByLifecycle,
  presentSeasonLifecycle,
  presentSeasonLifecycleSummary,
  presentSeasonStatus,
} from "@/lib/seasons/presentation";
import { PageHeader, PageLayout, Panel, StatusPill } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="min-h-64 p-6">
          正在读取可管理的赛事…
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}

async function AdminDashboardContent() {
  const admin = await resolveAdminPageAccess(requireAdmin);
  if (!admin) return <AdminAccessDenied />;

  const allSeasons = await listAdminSeasonDirectory();
  const seasonsByLifecycle = groupSeasonsByLifecycle(allSeasons);

  return (
    <PageLayout as="div" variant="standard" className="space-y-8">
      <PageHeader
        title="赛事"
        description={`${allSeasons.length} 个赛事`}
        actions={
          admin.role === "super_admin" ? (
            <Button size="sm" variant="outline" asChild>
              <Link href="/admin/seasons/new">新建赛事</Link>
            </Button>
          ) : undefined
        }
      />

      {allSeasons.length === 0 ? (
        <Panel contentClassName="space-y-3">
          <p className="text-[var(--color-fg-mid)]">还没有创建任何赛事。</p>
          {admin.role === "super_admin" && (
            <>
              <p className="text-sm text-[var(--color-fg-mid)]">
                第一届赛事会先保存为草稿，赛制与报名规则已按通用模板预填，之后可以随时调整。
              </p>
              <Button size="sm" asChild>
                <Link href="/admin/seasons/new?first=1">创建第一届赛事</Link>
              </Button>
            </>
          )}
        </Panel>
      ) : (
        <div className="space-y-10">
          {SEASON_LIFECYCLE_GROUPS.map((group) => {
            const groupSeasons = seasonsByLifecycle[group.key];
            if (groupSeasons.length === 0) return null;

            return (
              <section
                key={group.key}
                aria-labelledby={`season-group-${group.key}`}
                className="space-y-3"
              >
                <div className="flex items-end justify-between gap-3 border-b border-[var(--color-border)] pb-2">
                  <div>
                    <p className="font-mono text-[10px] tracking-[var(--tracking-label)] text-[var(--color-fg-dim)]">
                      {group.marker}
                    </p>
                    <h2
                      id={`season-group-${group.key}`}
                      className="mt-1 text-xl font-semibold text-[var(--color-fg)]"
                    >
                      {group.label}
                    </h2>
                  </div>
                  <span className="text-xs text-[var(--color-fg-dim)]">
                    {groupSeasons.length} 个赛事
                  </span>
                </div>

                <div className="grid gap-3">
                  {groupSeasons.map((season) => (
                    <Panel key={season.id} contentClassName="p-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/admin/${season.slug}`}
                              className="font-medium text-[var(--color-fg)] transition-colors hover:text-[var(--color-accent)]"
                            >
                              {season.name}
                            </Link>
                            <StatusPill {...presentSeasonLifecycle(season)} />
                            <StatusPill {...presentSeasonStatus(season.status)} />
                          </div>
                          <p className="mt-1 font-mono text-xs text-[var(--color-fg-dim)]">
                            {season.slug}
                          </p>
                          <p className="mt-2 text-sm text-[var(--color-fg-mid)]">
                            {presentSeasonLifecycleSummary(season)}
                          </p>
                        </div>

                        <Button size="sm" className="shrink-0" asChild>
                          <Link href={`/admin/${season.slug}`}>进入赛事工作区 →</Link>
                        </Button>
                      </div>
                    </Panel>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      <ContentReady module="admin" phase="primary" />
    </PageLayout>
  );
}
