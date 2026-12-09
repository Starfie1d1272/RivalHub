"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  acknowledgeRecoveryKey,
  completeSetup,
  createSetupAdmin,
  saveSetupBrand,
  saveSetupSmtp,
  sendSetupTestEmail,
  uploadSetupLogo,
} from "@/actions/setup";
import {
  Field,
  FilePicker,
  Panel,
  PhaseStep,
  StatusBanner,
  StatusPill,
} from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PASSWORD_POLICY_MESSAGE } from "@/lib/config/auth-config";
import {
  detectSmtpPresetId,
  SMTP_PRESETS,
  resolveSmtpPreset,
  type SmtpPresetId,
} from "@/lib/settings/smtp-presets";
import type { SetupWizardState } from "@/lib/setup/wizard-state";

const STEPS = ["管理员账号", "恢复密钥", "组织品牌", "发信配置"] as const;

export function SetupWizard({ state }: { state: SetupWizardState }) {
  const router = useRouter();
  const [step, setStep] = useState(state.claimed ? 2 : 1);
  const [pending, startTransition] = useTransition();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [keyConfirmed, setKeyConfirmed] = useState(false);
  const handoverPending = state.recoveryKey.handoverRequired;

  const [organizationName, setOrganizationName] = useState(state.brand.name);
  const [organizationShortName, setOrganizationShortName] = useState(state.brand.shortName);
  const [siteDescription, setSiteDescription] = useState(state.brand.description);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  // A saved configuration is echoed as-is; an unconfigured instance starts on
  // Resend because it needs no mailbox credentials from the organizer.
  const savedPreset = state.smtp.configured ? detectSmtpPresetId(state.smtp.host) : null;
  const initialPreset = resolveSmtpPreset(savedPreset ?? "resend");
  const [presetId, setPresetId] = useState<SmtpPresetId>(initialPreset.id);
  const [host, setHost] = useState(
    state.smtp.configured ? (state.smtp.host ?? "") : (initialPreset.host ?? ""),
  );
  const [port, setPort] = useState(
    state.smtp.configured && state.smtp.port
      ? String(state.smtp.port)
      : initialPreset.port
        ? String(initialPreset.port)
        : "",
  );
  const [secure, setSecure] = useState(
    state.smtp.configured ? (state.smtp.secure ?? true) : initialPreset.secure,
  );
  const [user, setUser] = useState(
    state.smtp.configured ? (state.smtp.user ?? "") : (initialPreset.defaultUser ?? ""),
  );
  const [pass, setPass] = useState("");
  const [credentialHint, setCredentialHint] = useState<string | null>(null);
  const [from, setFrom] = useState(state.smtp.from ?? "");
  const [recipient, setRecipient] = useState("");
  const preset = resolveSmtpPreset(presetId);

  function applyPreset(id: SmtpPresetId) {
    const next = resolveSmtpPreset(id);
    const nextHost = next.host ?? "";
    const nextUser = next.defaultUser ?? "";
    // A different provider means a different credential; never carry the old one over.
    if (nextHost !== host || nextUser !== user) {
      setPass("");
      setCredentialHint("已切换发信服务商，请填写新的发信凭据。");
    } else {
      setCredentialHint(null);
    }
    setPresetId(id);
    setHost(nextHost);
    setPort(next.port ? String(next.port) : "");
    setSecure(next.secure);
    setUser(nextUser);
  }

  function run(action: () => Promise<void>) {
    startTransition(async () => {
      try {
        await action();
      } catch {
        toast.error("操作失败，请刷新页面后重试。");
      }
    });
  }

  function submitAdmin() {
    run(async () => {
      const result = await createSetupAdmin({ email, password, confirmPassword });
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success("管理员账号已创建，恢复入口已永久关闭。");
      setPassword("");
      setConfirmPassword("");
      setStep(2);
      router.refresh();
    });
  }

  function confirmRecoveryKey() {
    run(async () => {
      const result = await acknowledgeRecoveryKey();
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success("已通知服务器清除私钥副本。");
      setStep(3);
      router.refresh();
    });
  }

  function submitBrand() {
    run(async () => {
      const saved = await saveSetupBrand({
        organizationName,
        organizationShortName,
        siteDescription,
      });
      if (!saved.success) {
        toast.error(saved.error.message);
        return;
      }
      if (logoFile) {
        const formData = new FormData();
        formData.set("file", logoFile);
        const uploaded = await uploadSetupLogo(formData);
        if (!uploaded.success) {
          toast.error(uploaded.error.message);
          return;
        }
      }
      toast.success("组织品牌已保存。");
      setStep(4);
      router.refresh();
    });
  }

  function submitSmtp() {
    run(async () => {
      const result = await saveSetupSmtp({
        preset: presetId,
        host,
        port: port ? Number(port) : undefined,
        secure,
        user,
        pass,
        from,
      });
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success("发信配置已保存。");
      setPass("");
      setCredentialHint(null);
      router.refresh();
    });
  }

  function submitTestEmail() {
    run(async () => {
      const result = await sendSetupTestEmail(recipient);
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success(result.data.summary);
    });
  }

  function finish() {
    run(async () => {
      const result = await completeSetup();
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success("初始化完成。");
      router.push("/admin/seasons/new?first=1");
    });
  }

  return (
    <div className="space-y-6">
      <div role="list" className="flex items-start">
        {STEPS.map((label, index) => (
          <PhaseStep
            key={label}
            label={label}
            stepNumber={index + 1}
            isDone={step > index + 1}
            isCurrent={step === index + 1}
            isLast={index === STEPS.length - 1}
          />
        ))}
      </div>

      {step === 1 && (
        <Panel label="第 1 步 · 创建管理员账号" contentClassName="space-y-4">
          <p className="text-sm text-[var(--color-fg-mid)]">
            创建首个超级管理员后即可登录管理后台，同时「从备份恢复」入口会立即永久关闭。邮箱验证状态会如实保持未验证，配通发信后可再补验。
          </p>
          <Field
            label="管理员邮箱"
            value={email}
            onChange={setEmail}
            type="email"
            autoComplete="email"
          />
          <Field
            label="登录密码"
            value={password}
            onChange={setPassword}
            type="password"
            autoComplete="new-password"
          />
          <Field
            label="确认密码"
            value={confirmPassword}
            onChange={setConfirmPassword}
            type="password"
            autoComplete="new-password"
          />
          <p className="text-xs text-[var(--color-fg-mid)]">{PASSWORD_POLICY_MESSAGE}</p>
          <Button onClick={submitAdmin} disabled={pending} data-pending={pending}>
            创建管理员并继续
          </Button>
        </Panel>
      )}

      {step === 2 && (
        <Panel label="第 2 步 · 下载离线恢复密钥" contentClassName="space-y-4">
          {state.recoveryKey.downloadable ? (
            <>
              <p className="text-sm text-[var(--color-fg-mid)]">
                这把私钥是解密本站加密备份的唯一凭据。下载后请离线妥善保管，并确认服务器不再保留副本。
              </p>
              {state.recoveryKey.fingerprint && (
                <p className="text-xs text-[var(--color-fg-mid)]">
                  公钥指纹：<code className="font-mono">{state.recoveryKey.fingerprint}</code>
                </p>
              )}
              <a
                href="/api/setup/recovery-key"
                download="rivalhub-recovery-key.txt"
                className="inline-flex h-10 items-center rounded-sm border border-input px-4 text-sm font-medium hover:border-[var(--color-fg-secondary)]"
              >
                下载「恢复密钥 + 交接说明」
              </a>
              <label className="flex items-start gap-2 text-sm text-[var(--color-fg-mid)]">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={keyConfirmed}
                  onChange={(event) => setKeyConfirmed(event.target.checked)}
                />
                <span>我已离线妥善保存该密钥，并理解丢失后无法恢复任何历史备份。</span>
              </label>
              <div className="flex flex-wrap gap-3">
                <Button onClick={confirmRecoveryKey} disabled={pending || !keyConfirmed}>
                  已保存，通知服务器清除副本
                </Button>
                {!state.recoveryKey.handoverRequired && (
                  <Button variant="ghost" onClick={() => setStep(3)} disabled={pending}>
                    稍后处理
                  </Button>
                )}
              </div>
              {state.recoveryKey.handoverRequired && (
                <p className="text-xs text-[var(--color-warn)]">
                  这把私钥是恢复任何历史备份的唯一凭据，必须先完成交接，并等服务器清除副本后才能结束初始化。
                </p>
              )}
            </>
          ) : (
            <>
              <StatusBanner
                tone="info"
                title="服务器上没有待下载的恢复私钥"
                sub="可能已经下载并清除，或服务器还没有安装维护组件。备份与恢复可稍后在后台的「备份与更新」中处理。"
              />
              {state.recoveryKey.handoverRequired ? (
                <p className="text-sm text-[var(--color-danger)]">
                  服务器报告仍有一把待交接的恢复私钥，但本页读取失败。请稍后刷新本页；在完成交接前不能结束初始化。
                </p>
              ) : (
                <Button onClick={() => setStep(3)} disabled={pending}>
                  跳过此步
                </Button>
              )}
            </>
          )}
        </Panel>
      )}

      {step === 3 && (
        <Panel label="第 3 步 · 设置组织品牌" contentClassName="space-y-4">
          {state.brand.managedByEnv && (
            <StatusBanner
              tone="warn"
              title="品牌配置由部署环境接管"
              sub="组织名称、简称与简介已在服务器环境变量中设置，本页不会覆盖它们。"
            />
          )}
          <Field label="组织名称" value={organizationName} onChange={setOrganizationName} />
          <Field
            label="简称（用于标题与页脚）"
            value={organizationShortName}
            onChange={setOrganizationShortName}
          />
          <div>
            <Label
              htmlFor="setup-site-description"
              className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
            >
              网站简介（可选）
            </Label>
            <Textarea
              id="setup-site-description"
              value={siteDescription}
              onChange={(event) => setSiteDescription(event.target.value)}
              rows={3}
            />
          </div>
          <FilePicker
            label="站点 Logo（可选）"
            accept="image/jpeg,image/png,image/webp"
            buttonLabel="选择 Logo 图片"
            hint="支持 JPG、PNG 或 WebP，大小不超过 1 MB。"
            value={logoFile}
            onChange={setLogoFile}
            preview
          />
          <div className="flex flex-wrap gap-3">
            <Button onClick={submitBrand} disabled={pending || state.brand.managedByEnv}>
              保存并继续
            </Button>
            <Button variant="ghost" onClick={() => setStep(4)} disabled={pending}>
              跳过此步
            </Button>
          </div>
        </Panel>
      )}

      {step === 4 && (
        <Panel label="第 4 步 · 配置发信或稍后配置" contentClassName="space-y-4">
          {state.smtp.managedByEnv ? (
            <StatusBanner
              tone="warn"
              title="发信配置由部署环境接管"
              sub="SMTP 已在服务器环境变量中配置，本页不会覆盖它。"
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {SMTP_PRESETS.map((option) => (
                  <Button
                    key={option.id}
                    size="sm"
                    variant={option.id === presetId ? "default" : "outline"}
                    onClick={() => applyPreset(option.id)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-[var(--color-fg-mid)]">{preset.note}</p>
              <Field
                label="发信服务器"
                value={host}
                onChange={setHost}
                placeholder="smtp.example.com"
                autoComplete="off"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="端口" value={port} onChange={setPort} autoComplete="off" mono />
                <label className="flex items-center gap-2 pt-6 text-sm text-[var(--color-fg-mid)]">
                  <input
                    type="checkbox"
                    checked={secure}
                    onChange={(event) => setSecure(event.target.checked)}
                  />
                  <span>使用 TLS 直连（465）</span>
                </label>
              </div>
              <Field
                label={preset.userHint}
                value={user}
                onChange={setUser}
                autoComplete="username"
              />
              <Field
                label={
                  state.smtp.configured && !credentialHint
                    ? `${preset.passHint}（留空表示不修改）`
                    : preset.passHint
                }
                value={pass}
                onChange={setPass}
                type="password"
                autoComplete="new-password"
              />
              {credentialHint && (
                <p className="text-xs text-[var(--color-warn)]">{credentialHint}</p>
              )}
              <Field
                label="发件人地址"
                value={from}
                onChange={setFrom}
                placeholder="noreply@example.com"
                autoComplete="off"
              />
              <div className="flex flex-wrap gap-3">
                <Button onClick={submitSmtp} disabled={pending}>
                  保存发信配置
                </Button>
                <StatusPill
                  label={state.smtp.configured ? "已配置" : "未配置"}
                  tone={state.smtp.configured ? "success" : "neutral"}
                />
              </div>
              <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
                <Field
                  label="测试收件邮箱"
                  value={recipient}
                  onChange={setRecipient}
                  type="email"
                  autoComplete="email"
                />
                <Button
                  variant="outline"
                  onClick={submitTestEmail}
                  disabled={pending || !state.smtp.configured}
                >
                  发送测试邮件
                </Button>
              </div>
            </>
          )}
          <div className="border-t border-[var(--color-border)] pt-4">
            <p className="mb-3 text-xs text-[var(--color-fg-mid)]">
              稍后配置也可以：公众自助注册会保持关闭，后台顶部会持续提示。
            </p>
            {handoverPending && (
              <div className="mb-3 space-y-2">
                <p className="text-sm text-[var(--color-warn)]">
                  服务器还没有完成恢复私钥清理，暂时不能结束初始化；清理完成后刷新本页即可继续。
                </p>
                <Button variant="outline" onClick={() => setStep(2)} disabled={pending}>
                  回到恢复密钥步骤
                </Button>
              </div>
            )}
            <Button onClick={finish} disabled={pending || handoverPending}>
              完成初始化并创建第一届赛事
            </Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
