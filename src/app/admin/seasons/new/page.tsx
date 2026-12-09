import Link from "next/link";

import { requireSuperAdmin } from "@/lib/auth/session";
import { resolveAdminPageAccess } from "@/lib/auth/admin-access";
import { createCompetitionTemplate, type CompetitionTemplate } from "@/lib/competition/templates";
import { SeasonForm } from "@/components/admin/SeasonForm";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { db } from "@/db/client";
import { loadCompetitivePlatformCatalog } from "@/lib/competitive/catalog";
import { PageHeader, PageLayout, Panel } from "@/components/rivalhub";

const TEMPLATE_KINDS: Record<CompetitionTemplate, string> = {
  rivals: "Rivals",
  major: "Major",
  custom: "自定义赛事",
};

function resolveTemplate(value: string | undefined): CompetitionTemplate {
  return value === "rivals" || value === "custom" ? value : "major";
}

export default async function NewSeasonPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[]; first?: string | string[] }>;
}) {
  if (!(await resolveAdminPageAccess(requireSuperAdmin))) return <AdminAccessDenied />;

  const params = await searchParams;
  const template = resolveTemplate(
    Array.isArray(params.template) ? params.template[0] : params.template,
  );
  const isFirstSeason = (Array.isArray(params.first) ? params.first[0] : params.first) === "1";
  const catalog = await loadCompetitivePlatformCatalog(db, { concurrent: true });

  return (
    <PageLayout variant="narrow" className="space-y-6">
      {isFirstSeason && (
        <>
          <PageHeader
            title="创建第一届赛事"
            description="赛事会先保存为草稿，名称、时间与规则都可以随时修改。"
          />
          <Panel contentClassName="space-y-2 text-sm text-[var(--color-fg-mid)]">
            <p>下面已按通用模板预填赛制与报名规则，不需要从零开始配置。</p>
            <p>带 * 的为必填项；保存后可以在赛事总览页顶部的「开赛筹备检查」里逐项补齐剩余工作。</p>
            <p>
              现在还不想创建？
              <Link href="/admin" className="ml-1 text-[var(--color-accent)] hover:underline">
                稍后创建，先去后台看看
              </Link>
            </p>
          </Panel>
        </>
      )}
      <SeasonForm
        mode="create"
        competitivePlatforms={catalog.map((platform) => ({
          key: platform.key,
          displayName: platform.displayName,
          seasons: platform.seasons.map((season) => ({
            seasonKey: season.seasonKey,
            label: season.label,
            active: season.active,
          })),
          ranks: platform.ranks.map((rank) => ({ rankKey: rank.rankKey, label: rank.label })),
        }))}
        initial={{
          name: "",
          slug: "",
          kind: TEMPLATE_KINDS[template],
          template,
          status: "draft",
          themeColor: null,
          registrationOpensAt: null,
          registrationClosesAt: null,
          rosterChangeClosesAt: null,
          endAt: null,
          ...createCompetitionTemplate(template),
        }}
      />
    </PageLayout>
  );
}
