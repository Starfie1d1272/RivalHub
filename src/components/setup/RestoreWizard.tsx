"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Field, FilePicker, Panel, StatusBanner, StatusPill } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type Source = "upload" | "r2";
type RequestState = "queued" | "running" | "succeeded" | "failed";

interface RestoreStatus {
  initialized: boolean;
  claimed: boolean;
  maintenance: {
    active: boolean;
    action: string | null;
    phase: string | null;
    message: string | null;
    startedAt: string | null;
  } | null;
  request: { state: RequestState; detail: string | null } | null;
}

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

/** Plain-language wording for the phases the server reports while restoring. */
const PHASE_LABELS: Record<string, string> = {
  restoring: "正在解密备份并还原数据",
  verifying: "数据已还原，正在启动网站并自检",
  failed: "恢复没有成功",
};

const DISASTER_RECOVERY_DOC =
  "https://github.com/Starfie1d1272/RivalHub/blob/main/docs/operations/disaster-recovery.md";

const POLL_INTERVAL_MS = 5000;

export function RestoreWizard() {
  const router = useRouter();
  const [source, setSource] = useState<Source>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [archiveFileName, setArchiveFileName] = useState<string | null>(null);
  const [agePrivateKey, setAgePrivateKey] = useState("");
  const [r2, setR2] = useState({
    accountId: "",
    accessKeyId: "",
    secretAccessKey: "",
    bucket: "",
    objectKey: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [status, setStatus] = useState<RestoreStatus | null>(null);
  const [retrying, setRetrying] = useState(false);
  const uploadRef = useRef<XMLHttpRequest | null>(null);

  const startUpload = useCallback(() => {
    if (!file) return;
    const request = new XMLHttpRequest();
    uploadRef.current = request;
    setUploading(true);
    setProgress(0);
    setArchiveFileName(null);
    request.open("POST", "/api/setup/restore/upload");
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      setUploading(false);
      if (request.status === 201) {
        const body = JSON.parse(request.responseText) as { fileName: string };
        setArchiveFileName(body.fileName);
        setProgress(100);
        toast.success("备份已上传完成，可以提交恢复请求。");
        return;
      }
      toast.error(readError(request.responseText) ?? "上传失败，请重试。");
    };
    request.onerror = () => {
      setUploading(false);
      toast.error("上传中断，请重试。");
    };
    request.onabort = () => {
      setUploading(false);
      setProgress(0);
      toast.message("已取消上传，服务器上的临时文件已清理。");
    };
    request.send(file);
  }, [file]);

  const cancelUpload = useCallback(() => {
    uploadRef.current?.abort();
    uploadRef.current = null;
  }, []);

  async function submitRestore() {
    setSubmitting(true);
    try {
      const response = await fetch("/api/setup/restore/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          archiveFileName: source === "upload" ? archiveFileName : null,
          agePrivateKey,
          r2: source === "r2" ? r2 : null,
          retry: retrying,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        requestId?: string;
        error?: string;
      } | null;
      if (!response.ok || !body?.requestId) {
        toast.error(body?.error ?? "恢复请求提交失败，请稍后重试。");
        return;
      }
      setRequestId(body.requestId);
      setRetrying(false);
      toast.success("恢复请求已提交，网站会短暂显示维护页。");
    } catch {
      toast.error("恢复请求提交失败，请检查网络后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!requestId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await fetch(
          `/api/setup/restore/status?requestId=${encodeURIComponent(requestId)}`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const body = (await response.json()) as RestoreStatus;
        if (cancelled) return;
        setStatus(body);
        if (body.initialized) router.replace("/login");
      } catch {
        // The website is being restarted while restoring; keep polling.
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [requestId, router]);

  if (requestId) {
    const state = status?.request?.state ?? "queued";
    const phase = status?.maintenance?.phase ?? null;
    return (
      <Panel label="正在恢复" contentClassName="space-y-4">
        <StatusBanner
          tone={state === "failed" ? "error" : "info"}
          title={state === "failed" ? "恢复没有成功" : "网站正在恢复数据，期间会显示维护页"}
          sub={
            state === "failed"
              ? (status?.request?.detail ??
                status?.maintenance?.message ??
                "请根据提示处理后重新提交。")
              : ((phase ? (PHASE_LABELS[phase] ?? "服务器正在处理恢复任务") : null) ??
                status?.maintenance?.message ??
                "恢复完成后本页会自动跳转到登录页；整个过程可能需要数分钟，请不要关闭服务器。")
          }
        />
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-fg-mid)]">
          <StatusPill label={`请求 ${requestId.slice(0, 8)}`} tone="neutral" />
          <StatusPill label={REQUEST_STATE_LABELS[state]} tone={REQUEST_STATE_TONES[state]} />
          {phase && <StatusPill label={PHASE_LABELS[phase] ?? phase} tone="info" />}
        </div>
        {state === "failed" && (
          <Button
            onClick={() => {
              setRetrying(true);
              setRequestId(null);
              setStatus(null);
              // The server already discarded the staged archive, so the stale
              // name must not be resubmitted; the local file stays selected.
              setArchiveFileName(null);
              setProgress(0);
            }}
          >
            重新开始恢复
          </Button>
        )}
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <StatusBanner
        tone="warn"
        title="仅当域名开启了 Cloudflare 代理且备份超过套餐上传限制（通常为 100 MB）时，建议优先使用 R2 拉取或命令行恢复"
        sub="Cloudflare Free / Pro 的单次上传上限为 100 MB，网页上传会在此之前被拦截。"
      />

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={source === "upload" ? "default" : "outline"}
          onClick={() => setSource("upload")}
        >
          本地上传 .tar.age
        </Button>
        <Button
          size="sm"
          variant={source === "r2" ? "default" : "outline"}
          onClick={() => setSource("r2")}
        >
          从 R2 拉取
        </Button>
      </div>

      {source === "upload" ? (
        <Panel label="本地上传备份" contentClassName="space-y-4">
          <FilePicker
            label="备份文件（.tar.age）"
            accept=".tar.age,application/octet-stream"
            buttonLabel="选择备份文件"
            hint="请选择从旧网站下载的 .tar.age 加密备份文件。"
            disabled={uploading}
            value={file}
            onChange={(next) => {
              setFile(next);
              setArchiveFileName(null);
              setProgress(0);
            }}
          />
          {uploading && (
            <div className="space-y-2">
              <div className="h-2 w-full overflow-hidden rounded-sm bg-[var(--color-panel-low)]">
                <div
                  className="h-full bg-[var(--color-accent)] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-[var(--color-fg-mid)]">已上传 {progress}%</p>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Button onClick={startUpload} disabled={!file || uploading}>
              {archiveFileName ? "重新上传" : "开始上传"}
            </Button>
            {uploading && (
              <Button variant="outline" onClick={cancelUpload}>
                取消上传
              </Button>
            )}
          </div>
          {archiveFileName && <StatusPill label="备份已就绪" tone="success" />}
        </Panel>
      ) : (
        <Panel label="从 Cloudflare R2 拉取" contentClassName="space-y-4">
          <p className="text-xs text-[var(--color-fg-mid)]">
            以下五项均为必填。可在 Cloudflare 控制台的 R2 页面创建存储桶与 API
            令牌后填写；「对象路径」是备份文件在存储桶中的完整路径（例如
            <code className="mx-1 font-mono">rivalhub-self-hosted/1731000000-abcd.tar.age</code>
            ）。
          </p>
          <Field
            label="Account ID（必填）"
            value={r2.accountId}
            onChange={(value) => setR2((current) => ({ ...current, accountId: value }))}
            autoComplete="off"
            mono
          />
          <Field
            label="Access Key ID（必填）"
            value={r2.accessKeyId}
            onChange={(value) => setR2((current) => ({ ...current, accessKeyId: value }))}
            autoComplete="off"
            mono
          />
          <Field
            label="Secret Access Key（必填）"
            value={r2.secretAccessKey}
            onChange={(value) => setR2((current) => ({ ...current, secretAccessKey: value }))}
            type="password"
            autoComplete="off"
            mono
          />
          <Field
            label="存储桶名称（必填）"
            value={r2.bucket}
            onChange={(value) => setR2((current) => ({ ...current, bucket: value }))}
            autoComplete="off"
            mono
          />
          <Field
            label="对象路径（必填）"
            value={r2.objectKey}
            onChange={(value) => setR2((current) => ({ ...current, objectKey: value }))}
            autoComplete="off"
            mono
          />
          <p className="text-xs text-[var(--color-fg-mid)]">
            这些凭据只用于这一次恢复，恢复完成后会立即从服务器上清除。
          </p>
        </Panel>
      )}

      <Panel label="离线恢复私钥" contentClassName="space-y-4">
        <div>
          <Label
            htmlFor="restore-age-private-key"
            className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
          >
            age 恢复私钥（必填）
          </Label>
          <textarea
            id="restore-age-private-key"
            className="min-h-24 w-full rounded-sm border border-input bg-[var(--color-panel-low)] p-3 font-mono text-xs"
            value={agePrivateKey}
            onChange={(event) => setAgePrivateKey(event.target.value)}
            placeholder="AGE-SECRET-KEY-..."
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <p className="text-xs text-[var(--color-fg-mid)]">
          可以直接粘贴私钥，也可以把当年下载的「恢复密钥 +
          交接说明」整份内容粘贴进来。恢复完成后服务器不会保留它。
        </p>
        <Button
          onClick={submitRestore}
          disabled={
            submitting || !agePrivateKey.trim() || (source === "upload" && !archiveFileName)
          }
        >
          提交恢复请求
        </Button>
      </Panel>

      <Panel label="命令行恢复（可选）" contentClassName="space-y-2">
        <p className="text-sm text-[var(--color-fg-mid)]">
          备份文件较大或网络不稳定？
          <a
            href={DISASTER_RECOVERY_DOC}
            target="_blank"
            rel="noreferrer"
            className="ml-1 text-[var(--color-accent)] hover:underline"
          >
            查看命令行恢复指南
          </a>
        </p>
      </Panel>
    </div>
  );
}

function readError(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { error?: string };
    return parsed.error ?? null;
  } catch {
    return null;
  }
}
