import { ContentReady } from "@/components/telemetry/ContentReady";
import { notFound } from "next/navigation";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { SeasonReadinessPanel } from "@/components/admin/SeasonReadinessPanel";
import { SeasonWorkspaceOverview } from "@/components/admin/SeasonWorkspaceOverview";
import { findAdminSeasonBySlug, resolveAdminSeasonPageAccess } from "@/lib/admin/season-context";
import { loadSeasonWorkspaceOverview } from "@/lib/admin/season-workspace/overview";
import { readSeasonReadiness } from "@/lib/seasons/readiness";

export default async function AdminSeasonOverviewPage({
  params,
}: {
  params: Promise<{ seasonSlug: string }>;
}) {
  const { seasonSlug } = await params;
  if (!(await resolveAdminSeasonPageAccess(seasonSlug))) return <AdminAccessDenied />;

  const data = await loadSeasonWorkspaceOverview(seasonSlug);
  if (!data) notFound();

  // Derived from current facts; only a draft season still has gaps to close.
  const season = await findAdminSeasonBySlug(seasonSlug);
  const readiness = season?.status === "draft" ? await readSeasonReadiness(season) : null;

  return (
    <>
      <div className="space-y-5">
        {readiness && <SeasonReadinessPanel readiness={readiness} />}
        <SeasonWorkspaceOverview data={data} />
      </div>
      <ContentReady module="admin" phase="primary" />
    </>
  );
}
