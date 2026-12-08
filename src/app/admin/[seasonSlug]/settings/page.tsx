import { findAdminSeasonBySlug } from "@/lib/admin/season-context";
import { notFound } from "next/navigation";

import { db } from "@/db/client";
import { requireSuperAdmin } from "@/lib/auth/session";
import { resolveAdminPageAccess } from "@/lib/auth/admin-access";
import {
  normalizeAffiliationRules,
  normalizeRegistrationConfig,
  normalizeStagePlan,
  normalizeTeamRegistrationConfig,
} from "@/lib/seasons/compatibility";
import { SeasonForm } from "@/components/admin/SeasonForm";
import { SeasonReadinessPanel } from "@/components/admin/SeasonReadinessPanel";
import { getSeasonConfirmationVersion } from "@/lib/seasons/confirmation";
import { readSeasonReadiness } from "@/lib/seasons/readiness";
import { toCSTDateTimeInput } from "@/lib/utils/date";
import { loadCompetitivePlatformCatalog } from "@/lib/competitive/catalog";
import { loadConversionPolicyProvenance } from "@/lib/competitive/conversion-policy-admin";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";

interface SeasonSettingsPageProps {
  params: Promise<{ seasonSlug: string }>;
}

export default async function SeasonSettingsPage({ params }: SeasonSettingsPageProps) {
  if (!(await resolveAdminPageAccess(requireSuperAdmin))) return <AdminAccessDenied />;

  const { seasonSlug } = await params;
  const seasonPromise = findAdminSeasonBySlug(seasonSlug);
  const [season, catalog, conversionPolicyProvenance] = await Promise.all([
    seasonPromise,
    loadCompetitivePlatformCatalog(db, { concurrent: true }),
    seasonPromise.then((season) =>
      season ? loadConversionPolicyProvenance(db, season.teamRegistrationConfig) : null,
    ),
  ]);
  if (!season) notFound();

  const readiness = season.status === "draft" ? await readSeasonReadiness(season) : null;

  return (
    <div className="max-w-3xl space-y-6">
      {readiness && <SeasonReadinessPanel readiness={readiness} />}
      <SeasonForm
        mode="edit"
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
          id: season.id,
          name: season.name,
          slug: season.slug,
          kind: season.kind,
          template: season.competitionTemplate,
          status: season.status,
          themeColor: season.themeColor,
          logoUrl: season.logoUrl,
          registrationOpensAt: toCSTDateTimeInput(season.registrationOpensAt),
          registrationClosesAt: toCSTDateTimeInput(season.registrationClosesAt),
          rosterChangeClosesAt: toCSTDateTimeInput(season.rosterChangeClosesAt),
          registrationOpenedAt: season.registrationOpenedAt,
          confirmation: {
            version: getSeasonConfirmationVersion(season),
            registrationOpensAt: season.registrationOpensAt?.toISOString() ?? null,
          },
          conversionPolicyProvenance,
          endAt: toCSTDateTimeInput(season.endAt),
          registrationMode: season.registrationMode,
          hasCaptainVoting: season.hasCaptainVoting,
          hasDraft: season.hasDraft,
          hasCommunityAwards: season.hasCommunityAwards,
          maxTeamSize: season.maxTeamSize,
          minTeamSize: season.minTeamSize,
          starterCount: season.starterCount,
          positions: season.positions,
          stagePlan: normalizeStagePlan(season.stagePlan),
          registrationConfig: normalizeRegistrationConfig(season.registrationConfig),
          teamRegistrationConfig: normalizeTeamRegistrationConfig(season.teamRegistrationConfig),
          affiliationRules: normalizeAffiliationRules(season.affiliationRules),
        }}
      />
    </div>
  );
}
