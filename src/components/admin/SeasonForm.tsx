"use client";

import { SeasonLogoEditor } from "@/components/admin/SeasonLogoEditor";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  createSeason as telemetry_createSeason,
  deleteSeason as telemetry_deleteSeason,
  openSeasonRegistration as telemetry_openSeasonRegistration,
  publishSeason as telemetry_publishSeason,
  updateSeason as telemetry_updateSeason,
  revertSeasonToDraft as telemetry_revertSeasonToDraft,
  revertSeasonToRegistration as telemetry_revertSeasonToRegistration,
  forceFinishSeason as telemetry_forceFinishSeason,
  archiveSeason as telemetry_archiveSeason,
  type SeasonFormInput,
} from "@/actions/seasons";
import {
  type PlayerType,
  type RegistrationConfig,
  type SeasonCapabilities,
  type InstitutionAffiliationRule,
  type TeamRegistrationConfig,
  type StagePlan,
} from "@/types/season";
import { checkStandardMajorCapabilities } from "@/lib/competition/definition";
import {
  createCompetitionTemplate,
  createMajor24Capabilities,
  createMajorDefaultCapabilities,
  type CompetitionTemplate,
} from "@/lib/competition/templates";
import { getSeasonEditCapabilities, type SeasonEditPhase } from "@/lib/seasons/edit";
import { formatCST } from "@/lib/utils/date";
import { ErrorCode } from "@/lib/errors";
import { PLAYER_TYPE_LABELS } from "@/lib/seasons/presentation";
import { rankValues, RANK_LABELS } from "@/lib/validators/registration";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";
import { InlineConfirm } from "@/components/rivalhub";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StagePlanEditor } from "@/components/admin/StagePlanEditor";
import { TeamConfigForm } from "@/components/admin/TeamConfigForm";
import { ThemeColorPicker } from "@/components/admin/ThemeColorPicker";
import { PositionEditor } from "@/components/admin/PositionEditor";
import { MapPoolEditor } from "@/components/admin/MapPoolEditor";
import {
  AffiliationRulesSummary,
  CompetitiveReferenceSummary,
  FrozenFact,
  LifecycleFacts,
  NO_RANK,
  SettingsPanel,
  SoloQualificationSummary,
  StagePlanSummary,
  TeamQualificationSummary,
  TeamRegistrationSummary,
  templateLabel,
  type CompetitivePlatformOption,
} from "@/components/admin/SeasonSettingsFacts";
import type { ConversionPolicyProvenance } from "@/lib/competitive/conversion-policy-admin";
import { observeAction } from "@/lib/telemetry/client";

const createSeason = observeAction("seasons.createSeason", telemetry_createSeason);
const deleteSeason = observeAction("seasons.deleteSeason", telemetry_deleteSeason);
const openSeasonRegistration = observeAction(
  "seasons.openSeasonRegistration",
  telemetry_openSeasonRegistration,
);
const publishSeason = observeAction("seasons.publishSeason", telemetry_publishSeason);
const updateSeason = observeAction("seasons.updateSeason", telemetry_updateSeason);
const revertSeasonToDraft = observeAction(
  "seasons.revertSeasonToDraft",
  telemetry_revertSeasonToDraft,
);
const revertSeasonToRegistration = observeAction(
  "seasons.revertSeasonToRegistration",
  telemetry_revertSeasonToRegistration,
);
const forceFinishSeason = observeAction("seasons.forceFinishSeason", telemetry_forceFinishSeason);
const archiveSeason = observeAction("seasons.archiveSeason", telemetry_archiveSeason);

const PLAYER_TYPES: PlayerType[] = ["enrolled", "graduated", "external"];

interface SeasonFormProps {
  mode: "create" | "edit";
  initial?: SeasonFormInput & {
    logoUrl?: string | null;
    registrationOpenedAt?: Date | null;
    conversionPolicyProvenance?: ConversionPolicyProvenance | null;
    confirmation?: { version: string; registrationOpensAt: string | null };
  };
  competitivePlatforms: CompetitivePlatformOption[];
}

const LIFECYCLE_CONFIRMATION = {
  publish: {
    title: "发布赛事？",
    action: "确认发布",
    effect: "发布后赛事将对外公开，核心赛制和资格规则将锁定。竞技参考会在实际开放报名时冻结。",
  },
  immediate: {
    title: "开放报名？",
    action: "确认开放报名",
    effect: "确认后立即开放报名，并冻结适用的竞技参考。已有计划时间会保留。",
  },
  early_force: {
    title: "提前开放报名？",
    action: "确认提前开放",
    effect: "确认后立即开放报名，原计划将改为实际开放时间，并冻结适用的竞技参考。",
  },
} as const;

interface LifecyclePreview {
  operation: keyof typeof LIFECYCLE_CONFIRMATION;
  seasonId: string;
  expectedVersion: string;
  name: string;
  registrationOpensAt: string | null;
}

function emptyToNull(value: string): string | null {
  return value.trim() === "" ? null : value;
}

function slugFromName(name: string): string {
  if (!name) return "";
  return name
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .toLowerCase()
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function lifecycleExplanation(phase: SeasonEditPhase): string {
  switch (phase) {
    case "draft":
      return "所有赛事定义仍可调整。发布后 URL 标识、赛事体系和公开竞赛规则将锁定。";
    case "published_preopen":
      return "公开赛事规则与跨平台换算规则版本已在发布时锁定。仍可调整报名时间；平台参考赛季、段位顺序与换算数据在实际开放报名时确定并锁定。";
    case "registration_opened":
      return "本届平台参考赛季、段位顺序、换算数据与实际开放时间已锁定；报名截止与名单调整截止在比赛开始前仍可调整。";
    case "playing":
      return "比赛已开始，公开规则和报名期配置已经冻结，仍可更新赛事名称、展示信息与结束时间。";
    case "terminal":
      return "赛事已结束，公开规则和报名期配置已经冻结，仍可更新赛事名称、展示信息与结束时间。";
  }
}

function LifecycleExplanation({ phase }: { phase: SeasonEditPhase }) {
  return (
    <div
      data-testid="season-lifecycle-explanation"
      className="rounded-sm border border-[var(--color-border)] bg-[var(--color-panel-hi)] px-4 py-3 text-sm text-[var(--color-fg-mid)]"
    >
      {lifecycleExplanation(phase)}
    </div>
  );
}

export function SeasonForm({ mode, initial, competitivePlatforms }: SeasonFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // The persisted competitionTemplate is the sole identity owner. Missing
  // identity is treated as custom instead of inferred from capability shape.
  const initialTemplate: CompetitionTemplate = initial?.template ?? "custom";
  const defaultTemplate = createCompetitionTemplate(initialTemplate);

  const defaultConfig = initial?.registrationConfig ?? defaultTemplate.registrationConfig;
  const defaultTeamConfig =
    initial?.teamRegistrationConfig ?? defaultTemplate.teamRegistrationConfig;

  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(mode === "edit");
  const [template, setTemplate] = useState<CompetitionTemplate>(initialTemplate);
  const [kind, setKind] = useState(initial?.kind ?? "Major");
  const [themeColor, setThemeColor] = useState(initial?.themeColor ?? "");
  const [pendingTemplate, setPendingTemplate] = useState<CompetitionTemplate | null>(null);
  const templateTrigger = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<LifecyclePreview | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [dangerAction, setDangerAction] = useState<
    "delete" | "revert-draft" | "revert-registration" | "finish" | "archive" | null
  >(null);
  const [registrationOpensAt, setRegistrationOpensAt] = useState(
    initial?.registrationOpensAt ?? "",
  );
  const [registrationClosesAt, setRegistrationClosesAt] = useState(
    initial?.registrationClosesAt ?? "",
  );
  const [rosterChangeClosesAt, setRosterChangeClosesAt] = useState(
    initial?.rosterChangeClosesAt ?? "",
  );
  const [endAt, setEndAt] = useState(initial?.endAt ?? "");
  const [registrationMode, setRegistrationMode] = useState<"solo" | "team">(
    initial?.registrationMode ?? defaultTemplate.registrationMode,
  );
  const [hasCaptainVoting, setHasCaptainVoting] = useState(
    initial?.hasCaptainVoting ?? defaultTemplate.hasCaptainVoting,
  );
  const [hasDraft, setHasDraft] = useState(initial?.hasDraft ?? defaultTemplate.hasDraft);
  const [hasCommunityAwards, setHasCommunityAwards] = useState(
    initial?.hasCommunityAwards ?? defaultTemplate.hasCommunityAwards,
  );
  const [maxTeamSize, setMaxTeamSize] = useState(
    initial?.maxTeamSize ?? defaultTemplate.maxTeamSize,
  );
  const [minTeamSize, setMinTeamSize] = useState(
    initial?.minTeamSize ?? defaultTemplate.minTeamSize,
  );
  const [starterCount, setStarterCount] = useState(
    initial?.starterCount ?? defaultTemplate.starterCount,
  );
  const [positions, setPositions] = useState(initial?.positions ?? defaultTemplate.positions);
  const [stagePlan, setStagePlan] = useState<StagePlan>(
    initial?.stagePlan ?? defaultTemplate.stagePlan,
  );
  const [allowedPlayerTypes, setAllowedPlayerTypes] = useState<PlayerType[]>([
    ...defaultConfig.allowedPlayerTypes,
  ]);
  const [currentMin, setCurrentMin] = useState(defaultConfig.rankThreshold.currentMin ?? NO_RANK);
  const [peakMin, setPeakMin] = useState(defaultConfig.rankThreshold.peakMin ?? NO_RANK);
  const [maxPerPosition, setMaxPerPosition] = useState(defaultConfig.maxPerPosition);
  const [screenshotCount, setScreenshotCount] = useState(defaultConfig.screenshotCount);
  const [maxTotal, setMaxTotal] = useState(defaultConfig.maxTotal);
  const [mapPool, setMapPool] = useState(defaultConfig.mapPool);
  const [teamConfig, setTeamConfig] = useState<TeamRegistrationConfig>(defaultTeamConfig);
  const [affiliationRules, setAffiliationRules] = useState<InstitutionAffiliationRule[]>([
    ...(initial?.affiliationRules ?? defaultTemplate.affiliationRules),
  ]);

  const editCapabilities = getSeasonEditCapabilities({
    status: initial?.status ?? "draft",
    registrationOpenedAt: initial?.registrationOpenedAt ?? null,
    competitionTemplate: initialTemplate,
  });
  const isBuiltIn = template !== "custom";
  const title = mode === "create" ? "新建赛季" : "赛季设置";
  const slugNeedsManualInput = mode === "create" && Boolean(name.trim()) && !slug.trim();

  function togglePlayerType(type: PlayerType) {
    setAllowedPlayerTypes((current) => {
      if (current.includes(type)) {
        return current.length === 1 ? current : current.filter((item) => item !== type);
      }
      return [...current, type];
    });
  }

  function applyTemplate(nextTemplate: CompetitionTemplate) {
    const next = createCompetitionTemplate(nextTemplate);
    setTemplate(nextTemplate);
    setKind(
      nextTemplate === "major" ? "Major" : nextTemplate === "rivals" ? "Rivals" : "自定义赛事",
    );
    applyCapabilities(next);
  }

  function requestTemplate(nextTemplate: CompetitionTemplate) {
    if (mode === "edit" && nextTemplate !== template) setPendingTemplate(nextTemplate);
    else applyTemplate(nextTemplate);
  }

  function applyCapabilities(capabilities: SeasonCapabilities) {
    setRegistrationMode(capabilities.registrationMode);
    setHasCaptainVoting(capabilities.hasCaptainVoting);
    setHasDraft(capabilities.hasDraft);
    setMaxTeamSize(capabilities.maxTeamSize);
    setMinTeamSize(capabilities.minTeamSize);
    setStarterCount(capabilities.starterCount);
    setPositions([...capabilities.positions]);
    setStagePlan(capabilities.stagePlan);
    setAllowedPlayerTypes(capabilities.registrationConfig.allowedPlayerTypes);
    setCurrentMin(capabilities.registrationConfig.rankThreshold.currentMin ?? NO_RANK);
    setPeakMin(capabilities.registrationConfig.rankThreshold.peakMin ?? NO_RANK);
    setMaxPerPosition(capabilities.registrationConfig.maxPerPosition);
    setScreenshotCount(capabilities.registrationConfig.screenshotCount);
    setMaxTotal(capabilities.registrationConfig.maxTotal);
    setMapPool([...capabilities.registrationConfig.mapPool]);
    setTeamConfig(capabilities.teamRegistrationConfig);
    setAffiliationRules([...capabilities.affiliationRules]);
  }

  function handleNameChange(nextName: string) {
    setName(nextName);
    if (mode === "create" && !slugManuallyEdited) {
      setSlug(slugFromName(nextName));
    }
  }

  function handleRegistrationModeChange(value: "solo" | "team") {
    setRegistrationMode(value);
    if (value === "team") {
      setHasCaptainVoting(false);
      setHasDraft(false);
    } else {
      setHasCaptainVoting(true);
      setHasDraft(true);
    }
  }

  function buildPayload(): SeasonFormInput {
    const registrationConfig: RegistrationConfig = {
      allowedPlayerTypes,
      rankThreshold: {
        currentMin: currentMin === NO_RANK ? null : currentMin,
        peakMin: peakMin === NO_RANK ? null : peakMin,
      },
      maxPerPosition,
      screenshotCount,
      maxTotal,
      mapPool,
    };

    return {
      id: initial?.id,
      name,
      slug,
      kind,
      template,
      themeColor: emptyToNull(themeColor),
      registrationOpensAt: editCapabilities.canEditRegistrationOpenSchedule
        ? emptyToNull(registrationOpensAt)
        : null,
      registrationClosesAt: editCapabilities.canEditRegistrationDeadlines
        ? emptyToNull(registrationClosesAt)
        : null,
      rosterChangeClosesAt: editCapabilities.canEditRegistrationDeadlines
        ? emptyToNull(rosterChangeClosesAt)
        : null,
      endAt: emptyToNull(endAt),
      registrationMode,
      hasCaptainVoting: registrationMode === "team" ? false : hasCaptainVoting,
      hasDraft: registrationMode === "team" ? false : hasDraft,
      hasCommunityAwards,
      minTeamSize,
      maxTeamSize,
      starterCount,
      positions,
      stagePlan,
      registrationConfig: { ...registrationConfig, mapPool },
      teamRegistrationConfig: teamConfig,
      affiliationRules,
    };
  }

  const payloadForCapabilities = buildPayload();
  const standardMajorCheck = checkStandardMajorCapabilities({
    ...payloadForCapabilities,
    registrationConfig: {
      ...payloadForCapabilities.registrationConfig,
      allowedPlayerTypes: [...payloadForCapabilities.registrationConfig.allowedPlayerTypes],
    },
    teamRegistrationConfig: teamConfig,
    affiliationRules,
  });
  const isMajorDisplayContext = template === "major";

  function handleSubmit() {
    const payload = buildPayload();
    const missing: string[] = [];
    if (!name.trim()) missing.push("名称");
    if (!slug.trim()) missing.push("URL 标识");
    if (missing.length > 0) {
      setValidationErrors(missing);
      toast.error(`请先填写：${missing.join("、")}`);
      return;
    }
    if (slugNeedsManualInput) {
      setValidationErrors(["URL 标识"]);
      toast.error("URL 标识无法从当前名称自动生成，请填写小写字母、数字或连字符。");
      return;
    }
    setValidationErrors([]);
    startTransition(async () => {
      const result = mode === "create" ? await createSeason(payload) : await updateSeason(payload);
      if (result.success) {
        toast.success(mode === "create" ? "赛季已创建" : "赛季已更新");
        // A new draft continues in the season overview; editing stays in place.
        if (mode === "create") router.push(`/admin/${result.data.slug}` as never);
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  }

  const lifecyclePreview = preview?.seasonId === initial?.id ? preview : null;
  const lifecycleCopy = lifecyclePreview
    ? LIFECYCLE_CONFIRMATION[lifecyclePreview.operation]
    : null;
  const canOpenLifecycleConfirmation = Boolean(
    initial?.confirmation &&
    (initial.status === "draft" ||
      (initial.status === "registration" && !initial.registrationOpenedAt)),
  );

  function requestLifecycleConfirmation() {
    if (!initial?.id || !initial.confirmation || !canOpenLifecycleConfirmation) return;
    const { version, registrationOpensAt } = initial.confirmation;
    const futureSchedule =
      registrationOpensAt && new Date(registrationOpensAt).getTime() > Date.now();
    setLifecycleError(null);
    setPreview({
      operation:
        initial.status === "draft" ? "publish" : futureSchedule ? "early_force" : "immediate",
      seasonId: initial.id,
      expectedVersion: version,
      name: initial.name,
      registrationOpensAt,
    });
  }

  function handleLifecycleConfirmation() {
    if (!lifecyclePreview || isPending) return;
    const { operation, seasonId, expectedVersion } = lifecyclePreview;
    setLifecycleError(null);
    startTransition(async () => {
      try {
        const result =
          operation === "publish"
            ? await publishSeason({ seasonId, expectedVersion })
            : await openSeasonRegistration({ seasonId, expectedVersion, mode: operation });
        if (!result.success) {
          setLifecycleError(result.error.message);
          if (
            result.error.code === ErrorCode.SEASON_CONFIGURATION_CHANGED ||
            result.error.code === ErrorCode.SEASON_INVALID_STATUS
          ) {
            setPreview(null);
            router.refresh();
          }
          return;
        }
        setPreview(null);
        if (operation === "publish") {
          toast.success("赛季已发布");
          router.push(`/admin/${result.data.slug}/settings` as never);
        } else {
          toast.success("报名已开放");
        }
        router.refresh();
      } catch {
        setLifecycleError("未能确认操作结果，请刷新后核对赛事状态。");
        setPreview(null);
        router.refresh();
      }
    });
  }

  function handleDelete() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await deleteSeason(initial.id!);
      if (result.success) {
        toast.success("赛季已删除");
        router.push("/admin");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  }

  function handleRevertToDraft() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await revertSeasonToDraft(initial.id!);
      if (result.success) {
        toast.success("已撤回至草稿");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  }

  function handleRevertToRegistration() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await revertSeasonToRegistration(initial.id!);
      if (result.success) {
        toast.success("已撤回至报名阶段");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  }

  function handleForceFinish() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await forceFinishSeason(initial.id!);
      if (result.success) {
        toast.success("赛季已手动结束");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  }

  function handleArchive() {
    if (!initial?.id) return;
    startTransition(async () => {
      const result = await archiveSeason(initial.id!);
      if (result.success) {
        toast.success("赛季已归档");
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    });
  }

  const saveButton =
    mode === "edit" ? (
      <div className="flex justify-end pt-2">
        <Button type="button" size="sm" disabled={isPending} onClick={handleSubmit}>
          {isPending ? "保存中…" : "保存"}
        </Button>
      </div>
    ) : null;
  const templatePicker = (
    <>
      <Select
        disabled={!editCapabilities.canEditTemplate}
        value={template}
        onValueChange={(value) => requestTemplate(value as CompetitionTemplate)}
      >
        <SelectTrigger
          id="season-template"
          ref={templateTrigger}
          className={mode === "create" ? "w-56" : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="rivals">Rivals</SelectItem>
          <SelectItem value="major">Major</SelectItem>
          <SelectItem value="custom">自定义赛事</SelectItem>
        </SelectContent>
      </Select>
      {pendingTemplate && (
        <InlineConfirm
          title="切换赛事体系会覆盖当前赛制配置"
          sub="请确认后应用新的内置模板。"
          returnFocusRef={templateTrigger}
          onCancel={() => setPendingTemplate(null)}
          onConfirm={() => {
            applyTemplate(pendingTemplate);
            setPendingTemplate(null);
          }}
        />
      )}
    </>
  );

  if (mode === "create") {
    return (
      <Card className="p-6 space-y-8">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-[var(--color-fg-dim)]">
            创建后仅保存为内部草稿；带 * 的为必填项，其余时间字段均可稍后填写。
          </p>
          <div className="mt-4">
            <LifecycleExplanation phase={editCapabilities.phase} />
          </div>
        </div>

        <section className="space-y-2">
          <Label htmlFor="season-template">赛事体系</Label>
          {templatePicker}
        </section>

        {isMajorDisplayContext && (
          <section
            aria-live="polite"
            className={
              standardMajorCheck.isStandardMajor
                ? "rounded-sm border border-[var(--color-ok-edge)] bg-[var(--color-ok-soft)] p-4 text-sm"
                : "rounded-sm border border-[var(--color-warn-edge)] bg-[var(--color-warn-soft)] p-4 text-sm"
            }
          >
            <div className="mb-4 max-w-sm space-y-2">
              <Label htmlFor="major-profile">Major 正赛规模</Label>
              <Select
                value={standardMajorCheck.managedProfile?.id ?? "unsupported"}
                onValueChange={(value) =>
                  setStagePlan(
                    value === "major-24"
                      ? createMajor24Capabilities().stagePlan
                      : createMajorDefaultCapabilities().stagePlan,
                  )
                }
                disabled={!editCapabilities.canEditPublicRules}
              >
                <SelectTrigger id="major-profile">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="major-32">Major 32 · 默认</SelectItem>
                  <SelectItem value="major-24">Major 24</SelectItem>
                  {!standardMajorCheck.managedProfile && (
                    <SelectItem value="unsupported" disabled>
                      当前赛制不受支持
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            {standardMajorCheck.isStandardMajor ? (
              <>
                <h2 className="font-semibold">标准 Major 摘要</h2>
                <p className="mt-1 text-[var(--color-fg-mid)]">
                  {standardMajorCheck.managedProfile?.entrantCapacity} 支队伍；队伍整体报名；每队{" "}
                  {minTeamSize}–{maxTeamSize} 人；
                  {standardMajorCheck.managedProfile?.swissStages.length} 个瑞士轮阶段；8
                  队单败淘汰。
                </p>
                <p className="mt-1 text-[var(--color-fg-mid)]">
                  {standardMajorCheck.managedProfile?.id === "major-24"
                    ? `${standardMajorCheck.managedProfile.swissStages.map((stage) => stage.name).join("、")}全部 BO3`
                    : `${standardMajorCheck.managedProfile?.swissStages[0]?.name}、${standardMajorCheck.managedProfile?.swissStages[1]?.name} 普通比赛 BO1，晋级/淘汰局 BO3；${standardMajorCheck.managedProfile?.swissStages[2]?.name} 全部 BO3`}
                  ；淘汰赛：四分之一决赛、半决赛 BO3，决赛 BO5。
                </p>
              </>
            ) : (
              <>
                <h2 className="font-semibold">Major 标准规则尚未完整应用。</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--color-fg-mid)]">
                  {standardMajorCheck.failures.slice(0, 4).map((check) => (
                    <li key={check.key}>{check.reason}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        <section className="space-y-4">
          <h2 className="font-semibold">基础信息</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="season-name">名称 *</Label>
              <Input
                id="season-name"
                value={name}
                aria-invalid={validationErrors.includes("名称")}
                onChange={(e) => handleNameChange(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="season-slug">URL 标识 *</Label>
              <Input
                id="season-slug"
                value={slug}
                aria-invalid={slugNeedsManualInput || validationErrors.includes("URL 标识")}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setSlug(e.target.value);
                }}
              />
              {slugNeedsManualInput ? (
                <p className="text-xs text-[var(--color-danger)] mt-1">
                  URL 标识无法从当前名称自动生成，请填写小写字母、数字或连字符。
                </p>
              ) : (
                <p className="text-xs text-[var(--color-fg-dim)] mt-1">
                  URL 路径标识，输入名称后自动生成，可手动修改
                </p>
              )}
            </div>
            <div>
              <Label>赛事体系</Label>
              <Input
                value={
                  template === "major" ? "Major" : template === "rivals" ? "Rivals" : "自定义赛事"
                }
                disabled
              />
            </div>
            <div>
              <Label>主题色</Label>
              <ThemeColorPicker value={themeColor} onChange={setThemeColor} />
            </div>
            <div>
              <Label htmlFor="registration-opens-at">报名开放时间</Label>
              <Input
                id="registration-opens-at"
                type="datetime-local"
                value={registrationOpensAt ?? ""}
                disabled={!editCapabilities.canEditRegistrationOpenSchedule}
                onChange={(e) => setRegistrationOpensAt(e.target.value)}
              />
            </div>
            {template !== "major" && (
              <div>
                <Label htmlFor="registration-closes-at">报名截止时间</Label>
                <Input
                  id="registration-closes-at"
                  type="datetime-local"
                  value={registrationClosesAt ?? ""}
                  disabled={!editCapabilities.canEditRegistrationDeadlines}
                  onChange={(e) => setRegistrationClosesAt(e.target.value)}
                />
              </div>
            )}
            {template !== "major" && (
              <div>
                <Label htmlFor="roster-change-closes-at">名单调整截止时间</Label>
                <Input
                  id="roster-change-closes-at"
                  type="datetime-local"
                  value={rosterChangeClosesAt ?? ""}
                  disabled={!editCapabilities.canEditRegistrationDeadlines}
                  onChange={(e) => setRosterChangeClosesAt(e.target.value)}
                />
              </div>
            )}
            {template !== "major" && (
              <div>
                <Label htmlFor="end-at">赛季结束时间</Label>
                <Input
                  id="end-at"
                  type="datetime-local"
                  value={endAt ?? ""}
                  onChange={(e) => setEndAt(e.target.value)}
                />
              </div>
            )}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold">功能</h2>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              aria-label="社区奖"
              checked={hasCommunityAwards}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={(e) => setHasCommunityAwards(e.target.checked)}
            />
            <span>
              <span className="font-medium">社区奖</span>
              <span className="mt-1 block text-xs text-[var(--color-fg-dim)]">
                默认启用；发布后按赛事公开规则锁定。关闭后公开页、后台入口和社区奖操作均不可用。
              </span>
            </span>
          </label>
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold">参赛与队伍设置</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>报名模式</Label>
              <Select
                value={registrationMode}
                disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                onValueChange={(v) => handleRegistrationModeChange(v as "solo" | "team")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="solo">个人报名</SelectItem>
                  <SelectItem value="team">队伍报名</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <PositionEditor
              value={positions}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={setPositions}
            />
            <div>
              <Label htmlFor="max-team-size">每队人数上限</Label>
              <Input
                id="max-team-size"
                type="number"
                min={1}
                value={maxTeamSize}
                disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                onChange={(e) => setMaxTeamSize(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="min-team-size">每队人数下限</Label>
              <Input
                id="min-team-size"
                type="number"
                min={1}
                value={minTeamSize}
                disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                onChange={(e) => setMinTeamSize(Number(e.target.value))}
              />
            </div>
            <div>
              <Label htmlFor="starter-count">首发人数</Label>
              <Input
                id="starter-count"
                type="number"
                min={1}
                value={starterCount}
                disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                onChange={(e) => setStarterCount(Number(e.target.value))}
              />
            </div>
          </div>
          {isBuiltIn && registrationMode === "team" && (
            <p className="text-xs text-[var(--color-fg-dim)]">
              内置赛事体系的报名模式、队伍规模与首发人数由标准规则固定。
            </p>
          )}
          {registrationMode === "solo" && (
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={hasCaptainVoting}
                  disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                  onChange={(e) => setHasCaptainVoting(e.target.checked)}
                />
                队长投票
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={hasDraft}
                  disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                  onChange={(e) => setHasDraft(e.target.checked)}
                />
                蛇形选秀
              </label>
            </div>
          )}
        </section>

        {registrationMode === "solo" && isBuiltIn && (
          <section className="space-y-4">
            <h2 className="font-semibold">比赛图池</h2>
            <MapPoolEditor
              value={mapPool}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={setMapPool}
            />
          </section>
        )}

        {registrationMode === "solo" && !isBuiltIn && (
          <section className="space-y-4">
            <h2 className="font-semibold">报名配置</h2>
            <div className="flex flex-wrap gap-4 text-sm">
              {PLAYER_TYPES.map((type) => (
                <label key={type} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowedPlayerTypes.includes(type)}
                    disabled={!editCapabilities.canEditPublicRules}
                    onChange={() => togglePlayerType(type)}
                  />
                  {PLAYER_TYPE_LABELS[type]}
                </label>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>当前段位门槛</Label>
                <Select
                  disabled={!editCapabilities.canEditPublicRules}
                  value={currentMin}
                  onValueChange={setCurrentMin}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_RANK}>无门槛</SelectItem>
                    {rankValues.map((rank) => (
                      <SelectItem key={rank} value={rank}>
                        {RANK_LABELS[rank]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>历史段位门槛</Label>
                <Select
                  disabled={!editCapabilities.canEditPublicRules}
                  value={peakMin}
                  onValueChange={setPeakMin}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_RANK}>无门槛</SelectItem>
                    {rankValues.map((rank) => (
                      <SelectItem key={rank} value={rank}>
                        {RANK_LABELS[rank]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="max-position">每位置上限</Label>
                <Input
                  id="max-position"
                  type="number"
                  min={1}
                  max={50}
                  value={maxPerPosition}
                  disabled={!editCapabilities.canEditPublicRules}
                  onChange={(e) => setMaxPerPosition(Number(e.target.value))}
                />
              </div>
              <div>
                <Label htmlFor="screenshot-count">截图链接数量</Label>
                <Input
                  id="screenshot-count"
                  type="number"
                  min={1}
                  max={5}
                  value={screenshotCount}
                  disabled={!editCapabilities.canEditPublicRules}
                  onChange={(e) => setScreenshotCount(Number(e.target.value))}
                />
              </div>
              <div className="sm:col-span-2">
                <MapPoolEditor
                  value={mapPool}
                  disabled={!editCapabilities.canEditPublicRules}
                  onChange={setMapPool}
                />
              </div>
            </div>
          </section>
        )}

        {registrationMode === "team" && template === "custom" && (
          <section className="space-y-4">
            <h2 className="font-semibold">队伍报名配置</h2>
            <TeamConfigForm
              value={teamConfig}
              maxTeamSize={maxTeamSize}
              competitivePlatforms={competitivePlatforms}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={setTeamConfig}
            />
          </section>
        )}
        {registrationMode === "team" && template === "major" && (
          <section className="space-y-4">
            <h2 className="font-semibold">5E 等效竞技资料</h2>
            <TeamConfigForm
              value={teamConfig}
              competitivePlatforms={competitivePlatforms}
              fallbackOnly
              disabled={!editCapabilities.canEditFallbackConversion}
              onChange={setTeamConfig}
            />
          </section>
        )}

        {registrationMode === "team" && (
          <section className="space-y-4">
            <h2 className="font-semibold">比赛图池</h2>
            <MapPoolEditor
              value={mapPool}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={setMapPool}
            />
          </section>
        )}

        {template === "custom" && (
          <section className="space-y-4">
            <h2 className="font-semibold">赛制配置</h2>
            <StagePlanEditor
              value={stagePlan}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={setStagePlan}
            />
          </section>
        )}

        <div className="flex flex-col items-end gap-2">
          {validationErrors.length > 0 && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              还缺少必填项：{validationErrors.join("、")}
            </p>
          )}
          <Button type="button" disabled={isPending || slugNeedsManualInput} onClick={handleSubmit}>
            {isPending ? "保存中…" : "保存为草稿"}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        <LifecycleExplanation phase={editCapabilities.phase} />
      </div>

      <SettingsPanel id="basic" label="基本信息">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="season-name">名称</Label>
            <Input
              id="season-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="season-slug">Slug</Label>
            <Input
              id="season-slug"
              value={slug}
              disabled={!editCapabilities.canEditSlug}
              onChange={(e) => {
                setSlugManuallyEdited(true);
                setSlug(e.target.value);
              }}
            />
            <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
              {editCapabilities.canEditSlug
                ? "草稿可修改 slug；名称修改不会自动重写已有 URL 标识。"
                : "发布后锁定 URL 标识。"}
            </p>
          </div>
          <div>
            <Label htmlFor="season-template">赛事体系</Label>
            {editCapabilities.canEditTemplate ? (
              templatePicker
            ) : (
              <Input id="season-template" value={templateLabel(template)} disabled />
            )}
            {!editCapabilities.canEditTemplate && (
              <div className="mt-3">
                <FrozenFact title={`赛事体系：${templateLabel(template)}`}>
                  发布后不能修改赛事体系与已公布的规则。
                </FrozenFact>
              </div>
            )}
          </div>
          <div>
            <Label>主题色</Label>
            <ThemeColorPicker value={themeColor} onChange={setThemeColor} />
          </div>
        </div>
        {saveButton}
      </SettingsPanel>

      {initial?.id && (
        <SettingsPanel id="logo" label="赛事 Logo">
          <SeasonLogoEditor seasonId={initial.id} logoUrl={initial.logoUrl ?? null} />
        </SettingsPanel>
      )}

      <SettingsPanel
        id="lifecycle"
        label={template === "major" ? "发布与开放报名" : "时间与生命周期"}
      >
        <LifecycleFacts
          status={initial?.status ?? "draft"}
          phase={editCapabilities.phase}
          registrationOpenedAt={initial?.registrationOpenedAt}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="registration-opens-at">报名开放时间</Label>
            <Input
              id="registration-opens-at"
              type="datetime-local"
              value={registrationOpensAt ?? ""}
              disabled={!editCapabilities.canEditRegistrationOpenSchedule}
              onChange={(e) => setRegistrationOpensAt(e.target.value)}
            />
            <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
              {editCapabilities.canEditRegistrationOpenSchedule
                ? "可稍后填写；留空表示赛事已公开但报名时间待定。"
                : "实际开放后锁定报名开放时间。"}
            </p>
          </div>
          {template !== "major" && (
            <div>
              <Label htmlFor="registration-closes-at">报名截止时间</Label>
              <Input
                id="registration-closes-at"
                type="datetime-local"
                value={registrationClosesAt ?? ""}
                disabled={!editCapabilities.canEditRegistrationDeadlines}
                onChange={(e) => setRegistrationClosesAt(e.target.value)}
              />
              <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                截止后不再接受新的报名。
                {editCapabilities.canEditRegistrationDeadlines
                  ? "比赛开始前仍可运营调整。"
                  : "比赛开始后锁定。"}
              </p>
            </div>
          )}
          {template !== "major" && (
            <div>
              <Label htmlFor="roster-change-closes-at">名单调整截止时间</Label>
              <Input
                id="roster-change-closes-at"
                type="datetime-local"
                value={rosterChangeClosesAt ?? ""}
                disabled={!editCapabilities.canEditRegistrationDeadlines}
                onChange={(e) => setRosterChangeClosesAt(e.target.value)}
              />
              <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                已报名队伍可在此之前自行调整本届名单；留空时回退到报名截止时间。
                {editCapabilities.canEditRegistrationDeadlines
                  ? "比赛开始前仍可运营调整。"
                  : "比赛开始后锁定。"}
              </p>
            </div>
          )}
          {template !== "major" && (
            <div>
              <Label htmlFor="end-at">赛季结束时间</Label>
              <Input
                id="end-at"
                type="datetime-local"
                value={endAt ?? ""}
                onChange={(e) => setEndAt(e.target.value)}
              />
              <p className="mt-1 text-xs text-[var(--color-fg-dim)]">
                用于赛事信息展示与赛后收尾；修改此时间不会自动结束赛事。
              </p>
            </div>
          )}
        </div>
        {template === "major" && initial?.slug && (
          <p className="mt-4 border-t border-[var(--color-border)] pt-4 text-sm text-[var(--color-fg-mid)]">
            Major 的报名截止、最终名单调整截止和 Main Event 计划开始时间统一在赛前准备中管理。{" "}
            <Link
              href={`/admin/${initial.slug}/prestart`}
              className="text-[var(--color-accent)] hover:underline"
            >
              前往赛前准备
            </Link>
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--color-border)] pt-4">
          {canOpenLifecycleConfirmation && (
            <AlertDialog
              open={lifecyclePreview !== null}
              onOpenChange={(open) => {
                if (isPending) return;
                if (open) requestLifecycleConfirmation();
                else setPreview(null);
              }}
            >
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant={initial?.status === "draft" ? "outline" : "default"}
                  disabled={isPending}
                >
                  {initial?.status === "draft" ? "发布赛季" : "开放报名"}
                </Button>
              </AlertDialogTrigger>
              {lifecyclePreview && lifecycleCopy && (
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{lifecycleCopy.title}</AlertDialogTitle>
                    <AlertDialogDescription>{lifecycleCopy.effect}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <dl className="space-y-2 text-sm [overflow-wrap:anywhere]">
                    <div>
                      <dt className="font-medium">已保存的赛事名称</dt>
                      <dd>{lifecyclePreview.name}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">已保存的报名开放计划</dt>
                      <dd>
                        {lifecyclePreview.registrationOpensAt
                          ? `${formatCST(lifecyclePreview.registrationOpensAt)}（北京时间）`
                          : "待定"}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-sm text-[var(--color-fg-secondary)]">
                    此操作使用已保存的设置。如需应用表单中的修改，请返回并先保存。
                  </p>
                  {lifecycleError && (
                    <p role="alert" className="text-sm text-[var(--color-danger)]">
                      {lifecycleError}
                    </p>
                  )}
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>返回设置</AlertDialogCancel>
                    <Button
                      type="button"
                      disabled={isPending}
                      onClick={handleLifecycleConfirmation}
                    >
                      {isPending ? "正在提交…" : lifecycleCopy.action}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              )}
            </AlertDialog>
          )}
        </div>
        {lifecycleError && !lifecyclePreview && (
          <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">
            {lifecycleError}
          </p>
        )}
        {saveButton}
      </SettingsPanel>

      <SettingsPanel id="registration" label="报名与名单">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label>报名模式</Label>
            <Select
              value={registrationMode}
              disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
              onValueChange={(v) => handleRegistrationModeChange(v as "solo" | "team")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="solo">个人报名</SelectItem>
                <SelectItem value="team">队伍报名</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <PositionEditor
            value={positions}
            disabled={!editCapabilities.canEditPublicRules}
            onChange={setPositions}
          />
          <div>
            <Label htmlFor="max-team-size">每队人数上限</Label>
            <Input
              id="max-team-size"
              type="number"
              min={1}
              value={maxTeamSize}
              disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
              onChange={(e) => setMaxTeamSize(Number(e.target.value))}
            />
          </div>
          <div>
            <Label htmlFor="min-team-size">每队人数下限</Label>
            <Input
              id="min-team-size"
              type="number"
              min={1}
              value={minTeamSize}
              disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
              onChange={(e) => setMinTeamSize(Number(e.target.value))}
            />
          </div>
          <div>
            <Label htmlFor="starter-count">首发人数</Label>
            <Input
              id="starter-count"
              type="number"
              min={1}
              value={starterCount}
              disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
              onChange={(e) => setStarterCount(Number(e.target.value))}
            />
          </div>
        </div>
        {isBuiltIn && registrationMode === "team" && (
          <>
            <FrozenFact title={`${templateLabel(template)} · 队伍报名规则`}>
              报名模式、队伍规模和首发人数由当前赛事体系统一确定。
            </FrozenFact>
            <TeamRegistrationSummary config={teamConfig} />
          </>
        )}
        {registrationMode === "solo" && (
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hasCaptainVoting}
                disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                onChange={(e) => setHasCaptainVoting(e.target.checked)}
              />
              队长投票
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hasDraft}
                disabled={!editCapabilities.canEditPublicRules || isBuiltIn}
                onChange={(e) => setHasDraft(e.target.checked)}
              />
              蛇形选秀
            </label>
          </div>
        )}
        {registrationMode === "team" && template === "custom" && (
          <div className="mt-5 border-t border-[var(--color-border)] pt-5">
            <TeamConfigForm
              view="team"
              value={teamConfig}
              maxTeamSize={maxTeamSize}
              competitivePlatforms={competitivePlatforms}
              disabled={!editCapabilities.canEditPublicRules}
              onChange={setTeamConfig}
            />
          </div>
        )}
        {editCapabilities.canEditPublicRules && saveButton}
      </SettingsPanel>

      <SettingsPanel id="qualification" label="资格规则">
        {registrationMode === "solo" && !isBuiltIn ? (
          <div className="space-y-5">
            <div className="space-y-3">
              <h3 className="text-sm font-medium">个人报名资格</h3>
              <div className="flex flex-wrap gap-4 text-sm">
                {PLAYER_TYPES.map((type) => (
                  <label key={type} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={allowedPlayerTypes.includes(type)}
                      disabled={!editCapabilities.canEditPublicRules}
                      onChange={() => togglePlayerType(type)}
                    />
                    {PLAYER_TYPE_LABELS[type]}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label>当前段位门槛</Label>
                  <Select
                    disabled={!editCapabilities.canEditPublicRules}
                    value={currentMin}
                    onValueChange={setCurrentMin}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_RANK}>无门槛</SelectItem>
                      {rankValues.map((rank) => (
                        <SelectItem key={rank} value={rank}>
                          {RANK_LABELS[rank]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>历史段位门槛</Label>
                  <Select
                    disabled={!editCapabilities.canEditPublicRules}
                    value={peakMin}
                    onValueChange={setPeakMin}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_RANK}>无门槛</SelectItem>
                      {rankValues.map((rank) => (
                        <SelectItem key={rank} value={rank}>
                          {RANK_LABELS[rank]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="max-position">每位置上限</Label>
                  <Input
                    id="max-position"
                    type="number"
                    min={1}
                    max={50}
                    value={maxPerPosition}
                    disabled={!editCapabilities.canEditPublicRules}
                    onChange={(e) => setMaxPerPosition(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label htmlFor="screenshot-count">截图链接数量</Label>
                  <Input
                    id="screenshot-count"
                    type="number"
                    min={1}
                    max={5}
                    value={screenshotCount}
                    disabled={!editCapabilities.canEditPublicRules}
                    onChange={(e) => setScreenshotCount(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
            <AffiliationRulesSummary rules={affiliationRules} />
          </div>
        ) : (
          <div className="space-y-5">
            {registrationMode === "solo" && (
              <SoloQualificationSummary
                allowedPlayerTypes={allowedPlayerTypes}
                currentMin={currentMin}
                peakMin={peakMin}
                maxPerPosition={maxPerPosition}
                screenshotCount={screenshotCount}
              />
            )}
            {registrationMode === "team" && <TeamQualificationSummary config={teamConfig} />}
            <AffiliationRulesSummary rules={affiliationRules} />
          </div>
        )}
        {editCapabilities.canEditPublicRules &&
          registrationMode === "solo" &&
          !isBuiltIn &&
          saveButton}
      </SettingsPanel>

      <SettingsPanel id="format" label="赛制与地图">
        <div className="space-y-5">
          <MapPoolEditor
            value={mapPool}
            disabled={!editCapabilities.canEditPublicRules}
            onChange={setMapPool}
          />
          {template === "major" && initial?.status === "registration" && (
            <p className="border-t border-[var(--color-border)] pt-4 text-sm text-[var(--color-fg-mid)]">
              正赛规模可在“赛前准备”中、且尚未产生依赖事实前调整。{" "}
              <Link
                href={`/admin/${initial.slug}/prestart`}
                className="text-[var(--color-accent)] hover:underline"
              >
                前往赛前准备
              </Link>
            </p>
          )}
          {template === "custom" ? (
            <div className="border-t border-[var(--color-border)] pt-5">
              <h3 className="mb-3 text-sm font-medium">赛程阶段</h3>
              <StagePlanEditor
                value={stagePlan}
                disabled={!editCapabilities.canEditPublicRules}
                onChange={setStagePlan}
              />
            </div>
          ) : (
            <div className="border-t border-[var(--color-border)] pt-5">
              <StagePlanSummary stagePlan={stagePlan} />
            </div>
          )}
        </div>
        {editCapabilities.canEditPublicRules && saveButton}
      </SettingsPanel>

      <SettingsPanel id="competitive" label="竞技参考">
        {template === "custom" &&
        registrationMode === "team" &&
        editCapabilities.canEditPublicRules ? (
          <>
            <TeamConfigForm
              view="competitive"
              value={teamConfig}
              competitivePlatforms={competitivePlatforms}
              onChange={setTeamConfig}
            />
            {saveButton}
          </>
        ) : (
          <CompetitiveReferenceSummary
            config={teamConfig}
            platforms={competitivePlatforms}
            phase={editCapabilities.phase}
            policyProvenance={initial?.conversionPolicyProvenance}
          />
        )}
      </SettingsPanel>

      <SettingsPanel id="features" label="功能">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            aria-label="社区奖"
            checked={hasCommunityAwards}
            disabled={!editCapabilities.canEditPublicRules}
            onChange={(e) => setHasCommunityAwards(e.target.checked)}
          />
          <span>
            <span className="font-medium">社区奖</span>
            <span className="mt-1 block text-xs text-[var(--color-fg-dim)]">
              默认启用；发布后按赛事公开规则锁定。关闭后公开页、后台入口和社区奖操作均不可用。
            </span>
          </span>
        </label>
        {!editCapabilities.canEditPublicRules && (
          <div className="mt-4">
            <FrozenFact title={`社区奖：${hasCommunityAwards ? "已启用" : "已关闭"}`}>
              社区奖是赛事公开 capability；发布后不能再改变，入口和服务端操作会继续消费这个事实。
            </FrozenFact>
          </div>
        )}
        {editCapabilities.canEditPublicRules && saveButton}
      </SettingsPanel>

      <SettingsPanel id="danger" label="危险操作">
        <div className="space-y-3">
          {initial?.status === "draft" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">删除草稿赛季</p>
                <p className="text-sm text-[var(--color-fg-mid)]">
                  只有尚未产生报名、队伍或赛程事实的草稿可以删除。
                </p>
              </div>
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={() => setDangerAction("delete")}
              >
                删除赛季
              </Button>
            </div>
          )}
          {initial?.status === "registration" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">撤回至草稿</p>
                <p className="text-sm text-[var(--color-fg-mid)]">
                  撤回前由服务端检查赛事是否仍没有历史事实。
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDangerAction("revert-draft")}
              >
                撤回至草稿
              </Button>
            </div>
          )}
          {initial?.status === "voting" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">撤回至报名阶段</p>
                <p className="text-sm text-[var(--color-fg-mid)]">
                  该操作会清空本届投票，请确认需要重新投票。
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDangerAction("revert-registration")}
              >
                撤回至报名阶段
              </Button>
            </div>
          )}
          {initial?.status === "playing" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">手动结束赛事</p>
                <p className="text-sm text-[var(--color-fg-mid)]">
                  仅用于无法自动结束的情况；操作会记录赛事结果和处理记录。
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDangerAction("finish")}
              >
                手动结束赛季
              </Button>
            </div>
          )}
          {initial?.status === "finished" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">归档赛事</p>
                <p className="text-sm text-[var(--color-fg-mid)]">
                  归档后赛事进入历史记录，后续仅允许规定的赛后处理。
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setDangerAction("archive")}
              >
                归档赛季
              </Button>
            </div>
          )}
          {!(["draft", "registration", "voting", "playing", "finished"] as const).includes(
            initial?.status as never,
          ) && <p className="text-sm text-[var(--color-fg-mid)]">当前状态没有可用的危险操作。</p>}
        </div>
        <SeasonDangerConfirmation
          action={dangerAction}
          onOpenChange={(open) => {
            if (!open) setDangerAction(null);
          }}
          onConfirm={() => {
            const action = dangerAction;
            setDangerAction(null);
            if (action === "delete") handleDelete();
            if (action === "revert-draft") handleRevertToDraft();
            if (action === "revert-registration") handleRevertToRegistration();
            if (action === "finish") handleForceFinish();
            if (action === "archive") handleArchive();
          }}
        />
      </SettingsPanel>
    </div>
  );
}

const DANGER_CONFIRMATION = {
  delete: {
    title: "确认删除这个草稿赛季？",
    description: "删除后该草稿赛季及其配置不能恢复。",
    action: "删除赛季",
  },
  "revert-draft": {
    title: "确认撤回至草稿？",
    description: "此操作仅在无任何报名记录时允许。",
    action: "撤回至草稿",
  },
  "revert-registration": {
    title: "确认撤回至报名阶段？",
    description: "所有投票记录将被清空。",
    action: "撤回至报名阶段",
  },
  finish: {
    title: "确认手动结束赛季？",
    description: "此操作只用于无法自动结束的极端情况。",
    action: "手动结束",
  },
  archive: {
    title: "确认归档赛季？",
    description: "归档后赛季将移至历史记录。",
    action: "归档赛季",
  },
} as const;

function SeasonDangerConfirmation({
  action,
  onOpenChange,
  onConfirm,
}: {
  action: keyof typeof DANGER_CONFIRMATION | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const content = action ? DANGER_CONFIRMATION[action] : null;
  return (
    <AlertDialog open={Boolean(content)} onOpenChange={onOpenChange}>
      {content && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{content.title}</AlertDialogTitle>
            <AlertDialogDescription>{content.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={onConfirm}
            >
              {content.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
