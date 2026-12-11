"use client";

import { useRouter } from "next/navigation";
import { Suspense, use, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  requestBackupNow,
  requestR2Test,
  requestUpgrade,
  saveAutoUpgradeWindow,
  saveBackupPolicy,
} from "@/actions/maintenance";
import { Panel, StatusPill } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface MaintenanceNoticeView {
  active: boolean;
  action: string | null;
  phase: string | null;
  message: string | null;
  startedAt: string | null;
}

type RequestState = "queued" | "running" | "succeeded" | "failed";

type SiteState = "unchanged" | "recovered" | "maintenance" | "unknown";

/** The host request kinds this tab tracks; only some of them change server facts. */
type TrackedKind = "upgrade" | "configure_upgrade" | "backup_now" | "configure_backup" | "test_r2";

interface TrackedRequest {
  label: string;
  kind: TrackedKind;
  requestId: string;
  state: RequestState;
  detail: string | null;
  phase?: string | null;
  siteState?: SiteState | null;
  rawDetail?: string | null;
  trigger?: "manual" | "auto" | null;
  finishedAt?: string | null;
}

/** Raw host result facts; only upgrade results carry a site state. */
interface MaintenanceLastResult {
  requestId: string | null;
  action: string | null;
  ok: boolean | null;
  status: string | null;
  summary: string | null;
  phase: string | null;
  siteState: string | null;
  rawDetail: string | null;
  trigger: string | null;
  finishedAt: string | null;
}

export interface BackupReleaseView {
  currentTag: string | null;
  manifestConfigured: boolean;
  /** False when the remote manifest was not reached; no upgrade path may be claimed. */
  manifestChecked: boolean;
  latestTag: string | null;
  latestImage: string | null;
  upgradeAvailable: boolean | null;
  autoUpgradeAllowed: boolean;
  autoUpgradeBlockReason: string | null;
  upgradeNotice: string | null;
}

export interface BackupUpdateTabProps {
  available: boolean;
  unavailableReason: string | null;
  notice: MaintenanceNoticeView | null;
  heartbeatAt: string | null;
  ageKeyFingerprint: string | null;
  backupPolicy: {
    enabled: boolean | null;
    schedule: string | null;
    localCopies: number | null;
    retentionDays: number | null;
    r2Configured: boolean;
    r2Bucket: string | null;
    r2AccountId: string | null;
  };
  lastBackup: {
    finishedAt: string | null;
    bytes: number | null;
    ok: boolean | null;
    summary: string | null;
  } | null;
  upgradePolicy: { enabled: boolean | null; windowStart: string | null; windowEnd: string | null };
  downloads: string[];
  readiness: {
    ready: boolean;
    inProgressMatches: number;
    activeVetoSessions: number;
    upcomingMatches: number;
    activeLiveSessions: number;
  };
  release: BackupReleaseView;
  /** Streamed remote release check so switching to this tab never blocks on network. */
  releasePromise?: Promise<BackupReleaseView>;
  estimatedR2Bytes: number | null;
}

interface BackupFormValues {
  localCopies: string;
  retentionDays: string;
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKeyPrefix: string;
}

interface UpgradeWindowValues {
  enabled: boolean;
  windowStart: string;
  windowEnd: string;
}

interface MaintenanceStatus {
  available: boolean;
  notice: MaintenanceNoticeView | null;
  downloads: string[];
  lastBackup: BackupUpdateTabProps["lastBackup"];
  backupPolicy: BackupUpdateTabProps["backupPolicy"];
  currentJob: { requestId?: string; action?: string; phase?: string; startedAt?: string } | null;
  lastResult: MaintenanceLastResult | null;
  request: {
    state: RequestState;
    detail: string | null;
    phase?: string | null;
    siteState?: SiteState | null;
    rawDetail?: string | null;
    trigger?: "manual" | "auto" | null;
    finishedAt?: string | null;
  } | null;
}

const UPGRADE_BLOCK_REASONS: Record<string, string> = {
  unknown_current_tag: "无法识别当前版本号，无法判断是否可以自动更新。",
  min_auto_upgrade_from_missing: "发行版没有声明可自动更新的最低版本。",
  min_auto_upgrade_from_invalid: "发行版声明的最低版本无法识别。",
  current_tag_below_min_auto_upgrade_from: "当前版本低于该发行版允许自动更新的最低版本。",
};

const REQUEST_STATE_LABELS: Record<RequestState, string> = {
  queued: "已排队",
  running: "执行中",
  succeeded: "已完成",
  failed: "失败",
};

const REQUEST_STATE_TONES = {
  queued: "neutral",
  running: "warn",
  succeeded: "success",
  failed: "danger",
} as const;

const TRACKED_KIND_LABELS: Record<TrackedKind, string> = {
  upgrade: "版本更新",
  configure_upgrade: "自动更新设置",
  backup_now: "立即备份",
  configure_backup: "备份配置",
  test_r2: "R2 连通测试",
};

const SITE_STATE_LABELS: Record<SiteState, string> = {
  unchanged: "网站正常运行，未受本次维护影响。",
  recovered: "已自动回退到旧版本，网站已恢复正常运行。",
  maintenance: "网站仍处于维护停机状态，请按技术详情或服务器提示处理。",
  unknown: "无法确认网站当前状态，请登录服务器检查。",
};

function normalizeSiteState(value: string | null | undefined): SiteState {
  return value === "unchanged" || value === "recovered" || value === "maintenance"
    ? value
    : "unknown";
}

function resultFailed(result: { ok: boolean | null; status: string | null }): boolean {
  return result.ok === false || result.status === "failed";
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "未知";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GiB`;
}

function formatTime(value: string | null): string {
  if (!value) return "未知";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "未知"
    : date.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
}

const R2_FREE_TIER_BYTES = 10 * 1024 * 1024 * 1024;
const CLOUDFLARE_DASHBOARD_URL = "https://dash.cloudflare.com/";
const R2_DOC_URL = "https://developers.cloudflare.com/r2/";
const BACKUP_GUIDE_URL =
  "https://github.com/Starfie1d1272/RivalHub/blob/main/docs/guides/maintenance-and-handover.md#二每天自动加密备份与云端异地容灾";

const R2_FIELD_LABELS = {
  accountId: "R2 账户 ID",
  bucket: "存储桶名称",
  accessKeyId: "Access Key ID",
  secretAccessKey: "Secret Access Key",
} as const;

interface R2Credentials {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKeyPrefix?: string;
}

/**
 * An untouched form keeps the stored configuration. Once any R2 field changes
 * the operator must supply the complete set, so a half-filled form is never
 * silently saved or tested against the old credentials.
 */
function readR2Credentials(
  values: BackupFormValues,
  stored: { accountId: string | null; bucket: string | null },
): { credentials: R2Credentials | null; missing: string[] } {
  const filled = {
    accountId: values.accountId.trim(),
    bucket: values.bucket.trim(),
    accessKeyId: values.accessKeyId.trim(),
    secretAccessKey: values.secretAccessKey.trim(),
  };
  const changed =
    filled.accountId !== (stored.accountId ?? "").trim() ||
    filled.bucket !== (stored.bucket ?? "").trim() ||
    Boolean(filled.accessKeyId) ||
    Boolean(filled.secretAccessKey);
  if (!changed) return { credentials: null, missing: [] };
  const missing = (Object.keys(R2_FIELD_LABELS) as (keyof typeof R2_FIELD_LABELS)[])
    .filter((key) => !filled[key])
    .map((key) => R2_FIELD_LABELS[key]);
  if (missing.length > 0) return { credentials: null, missing };
  return {
    credentials: { ...filled, objectKeyPrefix: values.objectKeyPrefix || undefined },
    missing: [],
  };
}

export function BackupUpdateTab(props: BackupUpdateTabProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState(props.notice);
  const [downloads, setDownloads] = useState(props.downloads);
  const [lastBackup, setLastBackup] = useState(props.lastBackup);
  const [backupPolicy, setBackupPolicy] = useState(props.backupPolicy);
  const [tracked, setTracked] = useState<TrackedRequest | null>(null);
  const [lastResult, setLastResult] = useState<MaintenanceLastResult | null>(null);
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);
  // One maintenance task at a time: nothing else may be submitted while it runs.
  const inFlight = tracked !== null && (tracked.state === "queued" || tracked.state === "running");

  const backupForm = useForm<BackupFormValues>({
    defaultValues: {
      localCopies: String(props.backupPolicy.localCopies ?? 7),
      retentionDays: String(props.backupPolicy.retentionDays ?? 21),
      accountId: props.backupPolicy.r2AccountId ?? "",
      accessKeyId: "",
      secretAccessKey: "",
      bucket: props.backupPolicy.r2Bucket ?? "",
      objectKeyPrefix: "",
    },
  });
  const upgradeForm = useForm<UpgradeWindowValues>({
    defaultValues: {
      enabled: props.upgradePolicy.enabled ?? false,
      windowStart: props.upgradePolicy.windowStart ?? "03:00",
      windowEnd: props.upgradePolicy.windowEnd ?? "05:00",
    },
  });

  const poll = useCallback(async () => {
    if (!tracked) return;
    const requestId = tracked.requestId;
    try {
      const response = await fetch(
        `/api/admin/settings/maintenance?requestId=${encodeURIComponent(requestId)}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const status = (await response.json()) as MaintenanceStatus;
      setNotice(status.notice);
      setDownloads(status.downloads);
      setLastBackup(status.lastBackup);
      setBackupPolicy(status.backupPolicy);
      setLastResult(status.lastResult ?? null);
      if (status.request) {
        const next = status.request;
        // A stale response must never move the currently tracked request.
        setTracked((current) =>
          current && current.requestId === requestId
            ? {
                ...current,
                state: next.state,
                detail: next.detail,
                phase: next.phase ?? current.phase ?? null,
                siteState: next.siteState ?? current.siteState ?? null,
                rawDetail: next.rawDetail ?? current.rawDetail ?? null,
                trigger: next.trigger ?? current.trigger ?? null,
                finishedAt: next.finishedAt ?? current.finishedAt ?? null,
              }
            : current,
        );
      } else {
        // The host no longer knows this request (consumed without a job or
        // result): end tracking instead of staying queued forever.
        setTracked((current) => (current && current.requestId === requestId ? null : current));
      }
    } catch {
      /* Progress polling is best effort. */
    }
  }, [tracked]);

  useEffect(() => {
    if (!tracked || tracked.state === "succeeded" || tracked.state === "failed") return;
    const timer = window.setInterval(() => void poll(), 5000);
    return () => window.clearInterval(timer);
  }, [tracked, poll]);

  // Recover an in-flight host job (e.g. after a page reload) and surface the
  // latest maintenance result, including off-peak automatic upgrades.
  useEffect(() => {
    if (!props.available) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/admin/settings/maintenance", { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const status = (await response.json()) as MaintenanceStatus;
        if (cancelled) return;
        setNotice(status.notice);
        setDownloads(status.downloads);
        setLastBackup(status.lastBackup);
        setBackupPolicy(status.backupPolicy);
        setLastResult(status.lastResult ?? null);
        const job = status.currentJob;
        const kind = job?.action as TrackedKind | undefined;
        if (!job?.requestId || !kind || !(kind in TRACKED_KIND_LABELS)) return;
        const requestId = job.requestId;
        const result = status.lastResult?.requestId === requestId ? status.lastResult : null;
        setTracked((current) => {
          if (current) return current;
          if (result) {
            return {
              label: TRACKED_KIND_LABELS[kind],
              kind,
              requestId,
              state: resultFailed(result) ? "failed" : "succeeded",
              detail: result.summary ?? null,
              phase: result.phase ?? null,
              siteState: result.siteState ? normalizeSiteState(result.siteState) : null,
              rawDetail: result.rawDetail ?? null,
              trigger:
                result.trigger === "auto" ? "auto" : result.trigger === "manual" ? "manual" : null,
              finishedAt: result.finishedAt ?? null,
            };
          }
          return {
            label: TRACKED_KIND_LABELS[kind],
            kind,
            requestId,
            state: "running",
            detail: job.phase ?? null,
            phase: job.phase ?? null,
          };
        });
      } catch {
        /* Recovery is best effort; polling still works after a manual submit. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.available]);

  const completedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!tracked || tracked.state !== "succeeded") return;
    if (completedRef.current === tracked.requestId) return;
    completedRef.current = tracked.requestId;
    if (tracked.kind === "configure_backup") {
      // The host now owns the credentials: mirror its reported policy into the
      // form and drop the submitted secrets instead of waiting for a refresh.
      backupForm.setValue("accountId", backupPolicy.r2AccountId ?? "");
      backupForm.setValue("bucket", backupPolicy.r2Bucket ?? "");
      backupForm.setValue("accessKeyId", "");
      backupForm.setValue("secretAccessKey", "");
    }
    if (tracked.kind === "upgrade" || tracked.kind === "configure_backup") router.refresh();
  }, [tracked, backupForm, backupPolicy, router]);

  function run(
    label: string,
    kind: TrackedKind,
    action: () => Promise<
      | { success: true; data: { requestId: string } }
      | { success: false; error: { message: string } }
    >,
  ) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          toast.error(result.error.message);
          return;
        }
        setTracked({
          label,
          kind,
          requestId: result.data.requestId,
          state: "queued",
          detail: null,
        });
        toast.success(`${label}已提交。`);
        router.refresh();
      } catch {
        toast.error("操作失败，请刷新页面后重试。");
      }
    });
  }

  const readOnly = !props.available;

  function submitR2(kind: "configure_backup" | "test_r2", label: string) {
    return backupForm.handleSubmit((values) => {
      const { credentials, missing } = readR2Credentials(values, {
        accountId: backupPolicy.r2AccountId,
        bucket: backupPolicy.r2Bucket,
      });
      if (missing.length > 0) {
        toast.error(`请补齐 R2 凭据：${missing.join("、")}。`);
        return;
      }
      run(label, kind, () =>
        kind === "test_r2"
          ? requestR2Test({ r2: credentials })
          : saveBackupPolicy({
              localCopies: Number(values.localCopies),
              retentionDays: Number(values.retentionDays),
              r2: credentials,
            }),
      );
    })();
  }

  return (
    <div className="space-y-8">
      {readOnly && (
        <Panel contentClassName="space-y-2 p-4">
          <p className="text-sm font-medium text-[var(--color-warn)]">
            服务器还没有接入维护组件，本页的更新与备份操作暂时不可用。
          </p>
          <p className="text-sm text-[var(--color-fg-mid)]">
            {props.unavailableReason ?? "维护组件暂时不可用。"}
          </p>
          <p className="text-sm text-[var(--color-fg-mid)]">
            在服务器上可以直接使用维护脚本完成同样的操作：
            <code className="mx-1 font-mono">scripts/ops/backup.sh</code>立即备份，
            <code className="mx-1 font-mono">scripts/ops/update.sh</code>更新版本，
            <code className="mx-1 font-mono">scripts/ops/restore.sh</code>从备份恢复。
          </p>
        </Panel>
      )}

      {tracked && (
        <Panel contentClassName="space-y-2 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill label={tracked.label} tone="neutral" />
            <StatusPill
              label={REQUEST_STATE_LABELS[tracked.state]}
              tone={REQUEST_STATE_TONES[tracked.state]}
            />
            {tracked.trigger === "auto" && <StatusPill label="低峰自动更新" tone="neutral" />}
          </div>
          {tracked.detail && (
            <p
              className={
                tracked.state === "failed"
                  ? "text-sm text-[var(--color-danger)]"
                  : "text-sm text-[var(--color-fg-mid)]"
              }
            >
              {tracked.detail}
            </p>
          )}
          {tracked.state === "failed" && tracked.siteState && (
            <p className="text-sm text-[var(--color-fg-mid)]">
              本次操作结束时网站状态：{SITE_STATE_LABELS[tracked.siteState]}
            </p>
          )}
          <MaintenanceTechDetails
            entries={[
              ["阶段", tracked.phase ?? null],
              ["请求 ID", tracked.requestId],
              ["完成时间", tracked.finishedAt ? formatTime(tracked.finishedAt) : null],
              ["技术诊断", tracked.rawDetail ?? null],
            ]}
          />
        </Panel>
      )}

      {lastResult && (!tracked || tracked.requestId !== lastResult.requestId) && (
        <Panel contentClassName="space-y-2 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill label="最近一次维护结果" tone="neutral" />
            <StatusPill
              label={resultFailed(lastResult) ? "失败" : "已完成"}
              tone={resultFailed(lastResult) ? "danger" : "success"}
            />
            {lastResult.trigger === "auto" && <StatusPill label="低峰自动更新" tone="neutral" />}
          </div>
          {lastResult.summary && (
            <p
              className={
                resultFailed(lastResult)
                  ? "text-sm text-[var(--color-danger)]"
                  : "text-sm text-[var(--color-fg-mid)]"
              }
            >
              {lastResult.summary}
            </p>
          )}
          {resultFailed(lastResult) && lastResult.action === "upgrade" && (
            <p className="text-sm text-[var(--color-fg-mid)]">
              本次操作结束时网站状态：{SITE_STATE_LABELS[normalizeSiteState(lastResult.siteState)]}
            </p>
          )}
          <MaintenanceTechDetails
            entries={[
              ["阶段", lastResult.phase],
              ["请求 ID", lastResult.requestId],
              ["完成时间", lastResult.finishedAt ? formatTime(lastResult.finishedAt) : null],
              ["技术诊断", lastResult.rawDetail],
            ]}
          />
        </Panel>
      )}

      {notice?.active && (
        <Panel contentClassName="space-y-2 p-4">
          <div className="flex items-center gap-2">
            <StatusPill label="维护中" tone="warn" />
            <p className="text-sm font-medium text-[var(--color-fg)]">
              {notice.action ?? "维护任务"} · {notice.phase ?? "处理中"}
            </p>
          </div>
          {notice.message && <p className="text-sm text-[var(--color-fg-mid)]">{notice.message}</p>}
          <p className="text-xs text-[var(--color-fg-mid)]">
            开始时间：{formatTime(notice.startedAt)}
          </p>
        </Panel>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">版本与更新</h2>
        <Panel contentClassName="space-y-4 p-4">
          {props.releasePromise ? (
            <Suspense fallback={<ReleaseLoadingBody currentTag={props.release.currentTag} />}>
              <AsyncReleaseCardBody
                releasePromise={props.releasePromise}
                readOnly={readOnly}
                pending={pending}
                inFlight={inFlight}
                readiness={props.readiness}
                confirmUpgrade={confirmUpgrade}
                setConfirmUpgrade={setConfirmUpgrade}
                onRun={run}
              />
            </Suspense>
          ) : (
            <ReleaseCardBody
              release={props.release}
              readOnly={readOnly}
              pending={pending}
              inFlight={inFlight}
              readiness={props.readiness}
              confirmUpgrade={confirmUpgrade}
              setConfirmUpgrade={setConfirmUpgrade}
              onRun={run}
            />
          )}
        </Panel>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">低峰自动更新</h2>
        <Panel contentClassName="space-y-4 p-4">
          <label className="flex items-start gap-2 text-sm text-[var(--color-fg)]">
            <input type="checkbox" className="mt-1" {...upgradeForm.register("enabled")} />
            <span>允许在低峰时段自动安装新的稳定发行版</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label
                htmlFor="upgrade-window-start"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                开始时间（北京时间）
              </Label>
              <Input
                id="upgrade-window-start"
                type="time"
                {...upgradeForm.register("windowStart")}
              />
            </div>
            <div>
              <Label
                htmlFor="upgrade-window-end"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                结束时间（北京时间）
              </Label>
              <Input id="upgrade-window-end" type="time" {...upgradeForm.register("windowEnd")} />
            </div>
          </div>
          <p className="text-xs text-[var(--color-fg-mid)]">
            自动更新只在没有进行中比赛时执行；检测到比赛时会跳过本次窗口。
          </p>
          <Button
            disabled={readOnly || pending || inFlight}
            onClick={upgradeForm.handleSubmit((values) =>
              run("自动更新设置", "configure_upgrade", () => saveAutoUpgradeWindow(values)),
            )}
          >
            保存自动更新设置
          </Button>
        </Panel>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">数据备份</h2>
        <Panel contentClassName="space-y-4 p-4">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <dt className="text-xs text-[var(--color-fg-mid)]">最近备份时间</dt>
              <dd className="text-sm text-[var(--color-fg)]">
                {formatTime(lastBackup?.finishedAt ?? null)}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs text-[var(--color-fg-mid)]">最近备份体积</dt>
              <dd className="text-sm text-[var(--color-fg)]">
                {formatBytes(lastBackup?.bytes ?? null)}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs text-[var(--color-fg-mid)]">状态</dt>
              <dd className="text-sm text-[var(--color-fg)]">
                {lastBackup ? (lastBackup.ok === false ? "未成功" : "已完成") : "还没有备份记录"}
              </dd>
            </div>
          </dl>
          {lastBackup?.summary && (
            <p className="text-sm text-[var(--color-fg-mid)]">{lastBackup.summary}</p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              disabled={readOnly || pending || inFlight}
              onClick={() => run("立即备份", "backup_now", () => requestBackupNow())}
            >
              立即备份并准备下载
            </Button>
            <span className="text-xs text-[var(--color-fg-mid)]">
              备份完成后可以在下方下载到本地保存。
            </span>
          </div>

          {downloads.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-[var(--color-fg-mid)]">可下载的备份</p>
              <ul className="space-y-1">
                {downloads.map((file) => (
                  <li key={file}>
                    <a
                      href={`/api/admin/settings/backups/${encodeURIComponent(file)}`}
                      className="font-mono text-sm text-[var(--color-accent)] hover:underline"
                    >
                      {file}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">保留策略与异地备份</h2>
        <Panel contentClassName="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label
                htmlFor="local-copies"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                本地滚动份数（1–30，默认 7）
              </Label>
              <Input
                id="local-copies"
                type="number"
                min={1}
                max={30}
                {...backupForm.register("localCopies")}
              />
            </div>
            <div>
              <Label
                htmlFor="retention-days"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                R2 保留天数（1–30）
              </Label>
              <Input
                id="retention-days"
                type="number"
                min={1}
                max={30}
                {...backupForm.register("retentionDays")}
              />
            </div>
          </div>

          <p className="text-xs text-[var(--color-fg-mid)]">
            Cloudflare R2：{props.backupPolicy.r2Configured ? "已配置" : "未配置"}
            {props.backupPolicy.r2Bucket ? `（${props.backupPolicy.r2Bucket}）` : ""}
            {props.estimatedR2Bytes !== null &&
              `。按当前体积与保留天数估算，约占用免费额度 ${formatBytes(props.estimatedR2Bytes)} / ${formatBytes(R2_FREE_TIER_BYTES)}。`}
          </p>
          <p className="flex flex-wrap gap-3 text-xs">
            <a
              href={CLOUDFLARE_DASHBOARD_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-accent)] hover:underline"
            >
              打开 Cloudflare 控制台
            </a>
            <a
              href={R2_DOC_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-accent)] hover:underline"
            >
              查看 R2 官方文档
            </a>
            <a
              href={BACKUP_GUIDE_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--color-accent)] hover:underline"
            >
              查看配置说明
            </a>
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label
                htmlFor="r2-account-id"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                R2 账户 ID
              </Label>
              <Input id="r2-account-id" autoComplete="off" {...backupForm.register("accountId")} />
            </div>
            <div>
              <Label
                htmlFor="r2-bucket"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                存储桶名称
              </Label>
              <Input id="r2-bucket" autoComplete="off" {...backupForm.register("bucket")} />
            </div>
            <div>
              <Label
                htmlFor="r2-access-key"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                Access Key ID（留空保留原值）
              </Label>
              <Input
                id="r2-access-key"
                autoComplete="off"
                {...backupForm.register("accessKeyId")}
              />
            </div>
            <div>
              <Label
                htmlFor="r2-secret-key"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                Secret Access Key（留空保留原值）
              </Label>
              <Input
                id="r2-secret-key"
                type="password"
                autoComplete="new-password"
                {...backupForm.register("secretAccessKey")}
              />
            </div>
          </div>

          <p className="text-xs text-[var(--color-fg-mid)]">
            不改动任何 R2 字段时保留服务器上已有的配置；一旦修改或新增，四个字段必须同时填写。
          </p>

          <div className="flex flex-wrap gap-3">
            <Button
              disabled={readOnly || pending || inFlight}
              onClick={() => submitR2("configure_backup", "备份配置")}
            >
              保存备份配置
            </Button>
            <Button
              variant="outline"
              disabled={readOnly || pending || inFlight}
              onClick={() => submitR2("test_r2", "R2 连通测试")}
            >
              上传并删除测试对象
            </Button>
            {props.backupPolicy.r2Configured && (
              <Button
                variant="ghost"
                disabled={readOnly || pending || inFlight}
                onClick={backupForm.handleSubmit((values) =>
                  run("解除 R2 配置", "configure_backup", () =>
                    saveBackupPolicy({
                      localCopies: Number(values.localCopies),
                      retentionDays: Number(values.retentionDays),
                      r2: null,
                      clearR2: true,
                    }),
                  ),
                )}
              >
                解除 R2 配置
              </Button>
            )}
          </div>
        </Panel>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">社团换届交接清单</h2>
        <Panel contentClassName="space-y-3 p-4">
          <ul className="space-y-2 text-sm text-[var(--color-fg-mid)]">
            <li>
              离线恢复私钥：公钥指纹{" "}
              <code className="font-mono">{props.ageKeyFingerprint ?? "未知"}</code>
              。私钥必须由上一届离线移交，服务器上不保留副本。
            </li>
            <li>
              最近备份：{formatTime(lastBackup?.finishedAt ?? null)}，
              {lastBackup?.ok === false
                ? "未成功，交接前请先重新备份。"
                : "请确认交接前已下载一份到本地。"}
            </li>
            <li>云服务器与域名账号：确认 root 权限、SSH 密钥与域名注册商账号已移交。</li>
            <li>外部服务账号：发信邮箱、Steam、识别服务、验证码与 R2 的账号归属已移交。</li>
          </ul>
        </Panel>
      </section>
    </div>
  );
}

/** Collapsed technical facts with one-click copy; never shown by default. */
function MaintenanceTechDetails({ entries }: { entries: [string, string | null][] }) {
  const present = entries.filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (present.length === 0) return null;
  const text = present.map(([label, value]) => `${label}: ${value}`).join("\n");
  return (
    <details className="text-sm text-[var(--color-fg-mid)]">
      <summary className="cursor-pointer select-none">查看技术详情</summary>
      <div className="mt-2 space-y-2">
        <pre className="whitespace-pre-wrap break-all rounded-sm bg-[var(--color-surface-inset)] p-2 font-mono text-xs">
          {text}
        </pre>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(text).then(
              () => toast.success("技术详情已复制。"),
              () => toast.error("复制失败，请手动选择文本复制。"),
            );
          }}
        >
          复制技术详情
        </Button>
      </div>
    </details>
  );
}

interface ReleaseCardCommonProps {
  readOnly: boolean;
  pending: boolean;
  inFlight: boolean;
  readiness: BackupUpdateTabProps["readiness"];
  confirmUpgrade: boolean;
  setConfirmUpgrade: (value: boolean) => void;
  onRun: (
    label: string,
    kind: TrackedKind,
    action: () => Promise<
      | { success: true; data: { requestId: string } }
      | { success: false; error: { message: string } }
    >,
  ) => void;
}

function ReleaseLoadingBody({ currentTag }: { currentTag: string | null }) {
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <dt className="text-xs text-[var(--color-fg-mid)]">当前版本</dt>
          <dd className="text-sm font-mono text-[var(--color-fg)]">{currentTag ?? "未知"}</dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-[var(--color-fg-mid)]">最新稳定发行版</dt>
          <dd className="text-sm text-[var(--color-fg-mid)]">正在检查…</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled>立即更新</Button>
        <span className="text-xs text-[var(--color-fg-mid)]">
          正在检查最新版本，本地备份与配置操作不受影响。
        </span>
      </div>
    </>
  );
}

function AsyncReleaseCardBody({
  releasePromise,
  ...rest
}: ReleaseCardCommonProps & { releasePromise: Promise<BackupReleaseView> }) {
  const release = use(releasePromise);
  return <ReleaseCardBody release={release} {...rest} />;
}

function ReleaseCardBody({
  release,
  readOnly,
  pending,
  inFlight,
  readiness,
  confirmUpgrade,
  setConfirmUpgrade,
  onRun,
}: ReleaseCardCommonProps & { release: BackupReleaseView }) {
  const upgradeBlocked =
    !release.autoUpgradeAllowed || release.upgradeAvailable !== true || !release.latestTag;

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <dt className="text-xs text-[var(--color-fg-mid)]">当前版本</dt>
          <dd className="text-sm font-mono text-[var(--color-fg)]">
            {release.currentTag ?? "未知"}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-[var(--color-fg-mid)]">最新稳定发行版</dt>
          <dd className="text-sm font-mono text-[var(--color-fg)]">
            {release.latestTag ?? "未知"}
          </dd>
        </div>
      </dl>
      {release.latestImage && (
        <p className="break-all text-xs text-[var(--color-fg-mid)]">
          镜像：<code className="font-mono">{release.latestImage}</code>
        </p>
      )}

      {!release.manifestConfigured && (
        <p className="text-sm text-[var(--color-fg-mid)]">
          没有配置版本检查来源，无法自动获知新版本。请在服务器环境变量中设置版本清单地址，或使用维护脚本更新。
        </p>
      )}
      {release.manifestConfigured && !release.manifestChecked && (
        <p className="text-sm text-[var(--color-fg-mid)]">暂时无法检查最新版本，请稍后重试。</p>
      )}
      {release.manifestChecked && release.upgradeAvailable === false && (
        <p className="text-sm text-[var(--color-fg-mid)]">当前已经是最新稳定发行版。</p>
      )}
      {release.manifestChecked && !release.autoUpgradeAllowed && (
        <div className="space-y-2 rounded-sm border border-[var(--color-warn)] p-3">
          <p className="text-sm text-[var(--color-warn)]">
            {UPGRADE_BLOCK_REASONS[release.autoUpgradeBlockReason ?? ""] ??
              "当前版本不满足一键更新的条件。"}
          </p>
          {release.upgradeNotice && (
            <p className="text-sm text-[var(--color-fg-mid)]">{release.upgradeNotice}</p>
          )}
          <p className="text-sm text-[var(--color-fg-mid)]">
            请在服务器上使用维护脚本手工升级，并按发行说明完成数据库迁移。
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={readOnly || pending || inFlight || upgradeBlocked}
          onClick={() => {
            if (!readiness.ready) {
              setConfirmUpgrade(true);
              return;
            }
            onRun("更新到最新稳定版", "upgrade", () =>
              requestUpgrade({
                targetTag: release.latestTag ?? "",
                acknowledgeInProgress: false,
              }),
            );
          }}
        >
          立即更新
        </Button>
        <span className="text-xs text-[var(--color-fg-mid)]">
          更新会在服务器上执行，期间网站可能短暂不可用。
        </span>
      </div>

      {confirmUpgrade && (
        <div className="space-y-3 rounded-sm border border-[var(--color-danger)] p-3">
          <p className="text-sm text-[var(--color-danger)]">
            现在还有比赛正在进行或即将开始：进行中比赛 {readiness.inProgressMatches} 场、 进行中 BP{" "}
            {readiness.activeVetoSessions} 场、 一小时内开赛 {readiness.upcomingMatches} 场、
            进行中直播 {readiness.activeLiveSessions} 场。
          </p>
          <p className="text-sm text-[var(--color-fg-mid)]">更新会中断这些比赛。确认继续吗？</p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="destructive"
              disabled={pending || inFlight}
              onClick={() => {
                setConfirmUpgrade(false);
                onRun("强制更新", "upgrade", () =>
                  requestUpgrade({
                    targetTag: release.latestTag ?? "",
                    acknowledgeInProgress: true,
                  }),
                );
              }}
            >
              我已知晓，仍然更新
            </Button>
            <Button variant="ghost" onClick={() => setConfirmUpgrade(false)}>
              取消
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
