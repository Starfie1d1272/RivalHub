"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";

import type { ActionResult } from "@/types/action";

import {
  saveAdminOcr,
  saveAdminSmtp,
  saveAdminSteam,
  saveAdminTurnstile,
} from "@/actions/admin-settings";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";
import { Panel, StatusPill } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  detectSmtpPresetId,
  SMTP_PRESETS,
  resolveSmtpPreset,
  type SmtpPresetId,
} from "@/lib/settings/smtp-presets";

export interface ServiceTestView {
  lastTestedAt: string | null;
  status: "unknown" | "success" | "failure";
  summary: string | null;
}

export interface EcosystemCardView {
  key: string;
  title: string;
  description: string;
  statusLabel: string;
  tone: "success" | "warn" | "neutral";
  entries: { label: string; href: string }[];
  docHref: string;
  docLabel: string;
}

export interface ExternalServicesTabProps {
  smtp: {
    managedByEnv: boolean;
    configured: boolean;
    host: string | null;
    port: number | null;
    secure: boolean | null;
    user: string | null;
    from: string | null;
    hasSecret: boolean;
    test: ServiceTestView;
  };
  steam: { managedByEnv: boolean; hasSecret: boolean; test: ServiceTestView };
  ocr: {
    managedByEnv: boolean;
    provider: string | null;
    apiUrl: string | null;
    model: string | null;
    hasSecret: boolean;
    test: ServiceTestView;
  };
  turnstile: {
    managedByEnv: boolean;
    siteKey: string | null;
    hasSecret: boolean;
    test: ServiceTestView;
  };
  ecosystem: EcosystemCardView[];
}

interface SmtpFormValues {
  host: string;
  port: string;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

interface SteamFormValues {
  apiKey: string;
}

interface OcrFormValues {
  apiKey: string;
  apiUrl: string;
  model: string;
}

interface TurnstileFormValues {
  siteKey: string;
  secretKey: string;
}

const DOCS_BASE = "https://github.com/Starfie1d1272/RivalHub/blob/main/docs";
const GUIDE_DOC = `${DOCS_BASE}/guides/external-services.md`;
const STEAM_API_KEY_URL = "https://steamcommunity.com/dev/apikey";
const SILICONFLOW_CONSOLE_URL = "https://cloud.siliconflow.cn/";
const SILICONFLOW_PRICING_URL = "https://www.siliconflow.cn/pricing";
const TURNSTILE_DASHBOARD_URL = "https://dash.cloudflare.com/";
const TURNSTILE_DOC_URL = "https://developers.cloudflare.com/turnstile/";
const OCR_MODEL_PRESETS = ["Qwen/Qwen3.5-27B", "Qwen/Qwen3.5-9B"] as const;
/** An unconfigured instance starts here; it needs no mailbox credentials. */
const UNCONFIGURED_SMTP_PRESET_ID: SmtpPresetId = "resend";

const TEST_STATUS_LABELS = {
  unknown: "尚未实测",
  success: "实测通过",
  failure: "实测未通过",
} as const;

function formatTestedAt(value: string | null): string {
  if (!value) return "还没有实测过";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "还没有实测过"
    : `最近实测：${date.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}`;
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-[var(--color-accent)] hover:underline"
    >
      {children}
    </a>
  );
}

async function runServiceTest(
  body: Record<string, unknown>,
): Promise<{ ok: boolean; summary: string }> {
  const response = await fetch("/api/admin/settings/service-test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as
    | { success: true; data: { ok: boolean; summary: string } }
    | { success: false; error: { message: string } };
  if (!payload.success) return { ok: false, summary: payload.error.message };
  return { ok: payload.data.ok, summary: payload.data.summary };
}

function ServiceCard({
  title,
  description,
  links,
  managedByEnv,
  configured,
  test,
  onTest,
  testing,
  testControls,
  testDisabled = false,
  children,
}: {
  title: string;
  description: string;
  links?: { label: string; href: string }[];
  managedByEnv: boolean;
  configured: boolean;
  test: ServiceTestView;
  onTest: () => void;
  testing: boolean;
  /** Inputs the live test needs; rendered even when the configuration is env-managed. */
  testControls?: ReactNode;
  testDisabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Panel contentClassName="space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--color-fg)]">{title}</h3>
          <p className="text-xs text-[var(--color-fg-mid)]">{description}</p>
          {links && links.length > 0 && (
            <p className="flex flex-wrap gap-3 text-xs">
              {links.map((link) => (
                <ExternalLink key={link.href} href={link.href}>
                  {link.label}
                </ExternalLink>
              ))}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <StatusPill
            label={configured ? "已配置" : "未配置"}
            tone={configured ? "success" : "neutral"}
          />
          <StatusPill
            label={TEST_STATUS_LABELS[test.status]}
            tone={
              test.status === "success"
                ? "success"
                : test.status === "failure"
                  ? "danger"
                  : "neutral"
            }
          />
        </div>
      </div>

      {managedByEnv ? (
        <p className="text-sm text-[var(--color-warn)]">
          由部署环境管理（只读）。该服务的配置已在服务器环境变量中设置，本页不会覆盖它。
        </p>
      ) : (
        children
      )}

      <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
        {testControls}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onTest}
            disabled={testing || !configured || testDisabled}
          >
            {testing ? "实测中…" : "实测连通"}
          </Button>
          <span className="text-xs text-[var(--color-fg-mid)]">
            {formatTestedAt(test.lastTestedAt)}
          </span>
        </div>
        {test.summary && <p className="text-sm text-[var(--color-fg-mid)]">{test.summary}</p>}
      </div>
    </Panel>
  );
}

function TextField({
  id,
  label,
  type = "text",
  disabled,
  autoComplete = "off",
  ...register
}: {
  id: string;
  label: string;
  type?: string;
  disabled?: boolean;
  autoComplete?: string;
} & UseFormRegisterReturn) {
  return (
    <div>
      <Label
        htmlFor={id}
        className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
      >
        {label}
      </Label>
      <Input id={id} type={type} disabled={disabled} autoComplete={autoComplete} {...register} />
    </div>
  );
}

export function ExternalServicesTab({
  smtp,
  steam,
  ocr,
  turnstile,
  ecosystem,
}: ExternalServicesTabProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [testing, setTesting] = useState<string | null>(null);
  // A saved configuration is echoed as-is; an unconfigured instance starts on
  // Resend because it needs no mailbox credentials from the organizer.
  const savedPreset = smtp.configured ? detectSmtpPresetId(smtp.host) : null;
  const initialPreset = resolveSmtpPreset(savedPreset ?? UNCONFIGURED_SMTP_PRESET_ID);
  const [presetId, setPresetId] = useState<SmtpPresetId>(initialPreset.id);
  const [recipient, setRecipient] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const smtpForm = useForm<SmtpFormValues>({
    defaultValues: {
      host: smtp.configured ? (smtp.host ?? "") : (initialPreset.host ?? ""),
      port:
        smtp.configured && smtp.port
          ? String(smtp.port)
          : initialPreset.port
            ? String(initialPreset.port)
            : "",
      secure: smtp.configured ? (smtp.secure ?? true) : initialPreset.secure,
      user: smtp.configured ? (smtp.user ?? "") : (initialPreset.defaultUser ?? ""),
      pass: "",
      from: smtp.from ?? "",
    },
  });
  const steamForm = useForm<SteamFormValues>({ defaultValues: { apiKey: "" } });
  const ocrForm = useForm<OcrFormValues>({
    defaultValues: { apiKey: "", apiUrl: ocr.apiUrl ?? "", model: ocr.model ?? "" },
  });
  const turnstileForm = useForm<TurnstileFormValues>({
    defaultValues: { siteKey: turnstile.siteKey ?? "", secretKey: "" },
  });

  function applyPreset(id: SmtpPresetId) {
    const preset = resolveSmtpPreset(id);
    const current = smtpForm.getValues();
    // A different provider means a different credential; never carry the old one over.
    if ((preset.host ?? "") !== current.host || (preset.defaultUser ?? "") !== current.user) {
      smtpForm.setValue("pass", "");
    }
    setPresetId(id);
    smtpForm.setValue("host", preset.host ?? "");
    smtpForm.setValue("port", preset.port ? String(preset.port) : "");
    smtpForm.setValue("secure", preset.secure);
    smtpForm.setValue("user", preset.defaultUser ?? "");
  }

  function test(service: string, body: Record<string, unknown>) {
    setTesting(service);
    void (async () => {
      try {
        const outcome = await runServiceTest({ service, ...body });
        if (outcome.ok) toast.success(outcome.summary);
        else toast.error(outcome.summary);
        router.refresh();
      } catch {
        toast.error("实测请求没有完成，请检查网络后重试。");
      } finally {
        setTesting(null);
        setTurnstileToken("");
        setTurnstileResetKey((key) => key + 1);
      }
    })();
  }

  function save(action: () => Promise<ActionResult<unknown>>, ok: string, onSuccess?: () => void) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          toast.error(result.error.message);
          return;
        }
        onSuccess?.();
        toast.success(ok);
        router.refresh();
      } catch {
        toast.error("保存失败，请刷新页面后重试。");
      }
    });
  }

  const preset = resolveSmtpPreset(presetId);

  return (
    <div className="space-y-8">
      <ServiceCard
        title="发信邮件"
        description="用于报名确认、找回密码与管理员通知。没有它，新注册账号无法完成邮箱验证。"
        links={[{ label: "查看配置说明", href: `${GUIDE_DOC}#smtp` }]}
        managedByEnv={smtp.managedByEnv}
        configured={smtp.configured}
        test={smtp.test}
        testing={testing === "smtp"}
        onTest={() => test("smtp", { recipient })}
        testControls={
          <div className="space-y-2">
            <Label
              htmlFor="smtp-recipient"
              className="block text-xs font-medium text-[var(--color-fg-secondary)]"
            >
              测试收件邮箱
            </Label>
            <Input
              id="smtp-recipient"
              type="email"
              autoComplete="email"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
            />
          </div>
        }
      >
        <div className="space-y-4">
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
          <p className="text-xs text-[var(--color-fg-mid)]">
            免费邮箱与免费发信服务通常有每日发送上限（常见为每天 100
            封）。百人以上集中报名时，建议使用付费档或云邮件推送。
          </p>
          <TextField id="smtp-host" label="发信服务器" {...smtpForm.register("host")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="smtp-port" label="端口" {...smtpForm.register("port")} />
            <label className="flex items-center gap-2 pt-6 text-sm text-[var(--color-fg-mid)]">
              <input type="checkbox" {...smtpForm.register("secure")} />
              <span>使用 TLS 直连（465）</span>
            </label>
          </div>
          <TextField id="smtp-user" label={preset.userHint} {...smtpForm.register("user")} />
          <TextField
            id="smtp-pass"
            label={smtp.hasSecret ? `${preset.passHint}（留空表示不修改）` : preset.passHint}
            type="password"
            autoComplete="new-password"
            {...smtpForm.register("pass")}
          />
          <TextField id="smtp-from" label="发件人地址" {...smtpForm.register("from")} />
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={pending}
              onClick={smtpForm.handleSubmit((values) =>
                save(
                  () =>
                    saveAdminSmtp({
                      host: values.host,
                      port: values.port ? Number(values.port) : undefined,
                      secure: values.secure,
                      user: values.user,
                      pass: values.pass,
                      from: values.from,
                    }),
                  "发信配置已保存。",
                  () => smtpForm.reset({ ...values, pass: "" }),
                ),
              )}
            >
              保存发信配置
            </Button>
            {smtp.configured && (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  save(
                    () => saveAdminSmtp({ host: "", from: "", clear: true }),
                    "发信配置已清除。",
                    () => {
                      // Clearing leaves the instance unconfigured, so the form
                      // returns to the same defaults a fresh install starts on.
                      const preset = resolveSmtpPreset(UNCONFIGURED_SMTP_PRESET_ID);
                      setPresetId(preset.id);
                      smtpForm.reset({
                        host: preset.host ?? "",
                        port: preset.port ? String(preset.port) : "",
                        secure: preset.secure,
                        user: preset.defaultUser ?? "",
                        pass: "",
                        from: "",
                      });
                    },
                  )
                }
              >
                清除配置
              </Button>
            )}
          </div>
        </div>
      </ServiceCard>

      <ServiceCard
        title="Steam 选手资料"
        description="用于抓取选手的 Steam 官方资料与头像。"
        links={[
          { label: "申请 Steam Web API Key", href: STEAM_API_KEY_URL },
          { label: "查看配置说明", href: `${GUIDE_DOC}#steam` },
        ]}
        managedByEnv={steam.managedByEnv}
        configured={steam.hasSecret}
        test={steam.test}
        testing={testing === "steam"}
        onTest={() => test("steam", {})}
      >
        <div className="space-y-4">
          <TextField
            id="steam-api-key"
            label={steam.hasSecret ? "Steam Web API Key（留空表示不修改）" : "Steam Web API Key"}
            type="password"
            {...steamForm.register("apiKey")}
          />
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={pending}
              onClick={steamForm.handleSubmit((values) =>
                save(
                  () => saveAdminSteam({ apiKey: values.apiKey }),
                  "Steam 配置已保存。",
                  () => steamForm.reset({ apiKey: "" }),
                ),
              )}
            >
              保存 Steam 配置
            </Button>
            {steam.hasSecret && (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  save(
                    () => saveAdminSteam({ apiKey: "", clear: true }),
                    "Steam 配置已清除。",
                    () => steamForm.reset({ apiKey: "" }),
                  )
                }
              >
                清除配置
              </Button>
            )}
          </div>
        </div>
      </ServiceCard>

      <ServiceCard
        title="计分板 OCR"
        description="用于识别玩家数据截图中的计分板信息。"
        links={[
          { label: "注册 SiliconFlow 并创建 API Key", href: SILICONFLOW_CONSOLE_URL },
          { label: "查看价格", href: SILICONFLOW_PRICING_URL },
          { label: "查看配置说明", href: `${GUIDE_DOC}#ocr` },
        ]}
        managedByEnv={ocr.managedByEnv}
        configured={ocr.hasSecret}
        test={ocr.test}
        testing={testing === "ocr"}
        onTest={() => test("ocr", {})}
      >
        <div className="space-y-4">
          <TextField
            id="ocr-api-key"
            label={ocr.hasSecret ? "API Key（留空表示不修改）" : "API Key"}
            type="password"
            {...ocrForm.register("apiKey")}
          />
          <details className="rounded-sm border border-[var(--color-border)] p-3">
            <summary className="cursor-pointer text-sm text-[var(--color-fg-mid)]">
              高级项：模型与服务地址
            </summary>
            <div className="mt-3 space-y-4">
              <div>
                <Label
                  htmlFor="ocr-model-preset"
                  className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
                >
                  常用模型
                </Label>
                <select
                  id="ocr-model-preset"
                  defaultValue=""
                  className="w-full rounded-sm border border-[var(--color-border)] bg-[var(--color-panel-low)] px-3 py-2 text-sm"
                  onChange={(event) => {
                    if (event.target.value) ocrForm.setValue("model", event.target.value);
                  }}
                >
                  <option value="">从常用模型中选择…</option>
                  {OCR_MODEL_PRESETS.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </div>
              <TextField id="ocr-model" label="模型（可自定义）" {...ocrForm.register("model")} />
              <TextField id="ocr-api-url" label="服务地址" {...ocrForm.register("apiUrl")} />
              <p className="text-xs text-[var(--color-fg-mid)]">
                留空时使用默认模型与默认服务地址。修改后请用「实测连通」确认可用。
              </p>
            </div>
          </details>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={pending}
              onClick={ocrForm.handleSubmit((values) =>
                save(
                  () =>
                    saveAdminOcr({
                      apiKey: values.apiKey,
                      apiUrl: values.apiUrl,
                      model: values.model,
                      provider: ocr.provider ?? undefined,
                    }),
                  "识别服务配置已保存。",
                  () => ocrForm.reset({ ...values, apiKey: "" }),
                ),
              )}
            >
              保存识别服务配置
            </Button>
            {ocr.hasSecret && (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  save(
                    () => saveAdminOcr({ apiKey: "", clear: true }),
                    "识别服务配置已清除。",
                    () => ocrForm.reset({ apiKey: "", apiUrl: "", model: "" }),
                  )
                }
              >
                清除配置
              </Button>
            )}
          </div>
          <p className="text-xs text-[var(--color-fg-mid)]">
            「实测连通」会用内置的示例计分板图片真实识别一次，用来确认密钥、模型与额度都可用。
          </p>
        </div>
      </ServiceCard>

      <ServiceCard
        title="Cloudflare Turnstile 验证码"
        description="用于注册与敏感操作的人机验证，防止脚本批量注册。"
        links={[
          { label: "打开 Cloudflare 控制台", href: TURNSTILE_DASHBOARD_URL },
          { label: "查看 Turnstile 官方文档", href: TURNSTILE_DOC_URL },
          { label: "查看配置说明", href: `${GUIDE_DOC}#turnstile` },
        ]}
        managedByEnv={turnstile.managedByEnv}
        configured={turnstile.hasSecret && Boolean(turnstile.siteKey)}
        test={turnstile.test}
        testing={testing === "turnstile"}
        onTest={() => test("turnstile", { turnstileToken })}
        testDisabled={!turnstileToken}
        testControls={
          turnstile.siteKey ? (
            <div className="space-y-2">
              <p className="text-xs text-[var(--color-fg-mid)]">
                在当前浏览器完成一次验证后，再点击「实测连通」。
              </p>
              <TurnstileWidget
                siteKey={turnstile.siteKey}
                resetSignal={turnstileResetKey}
                onVerify={(token) => setTurnstileToken(token)}
                onError={() => toast.error("验证码加载失败，请刷新后重试。")}
              />
            </div>
          ) : null
        }
      >
        <div className="space-y-4">
          <ol className="list-decimal space-y-1 pl-5 text-xs text-[var(--color-fg-mid)]">
            <li>登录 Cloudflare 控制台，进入 Turnstile 页面并点击「添加站点」。</li>
            <li>填写站点名称，选择域名与验证模式（推荐「Managed」）。</li>
            <li>创建后复制「站点密钥」与「私钥」，分别填入下方两个输入框。</li>
            <li>保存后点击「实测连通」，在当前浏览器完成一次真人验证。</li>
          </ol>
          <TextField
            id="turnstile-site-key"
            label="站点密钥"
            {...turnstileForm.register("siteKey")}
          />
          <TextField
            id="turnstile-secret-key"
            label={turnstile.hasSecret ? "私钥（留空表示不修改）" : "私钥"}
            type="password"
            {...turnstileForm.register("secretKey")}
          />
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={pending}
              onClick={turnstileForm.handleSubmit((values) =>
                save(
                  () => saveAdminTurnstile(values),
                  "验证码配置已保存。",
                  () => turnstileForm.reset({ ...values, secretKey: "" }),
                ),
              )}
            >
              保存验证码配置
            </Button>
            {turnstile.hasSecret && (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  save(
                    () => saveAdminTurnstile({ siteKey: "", secretKey: "", clear: true }),
                    "验证码配置已清除。",
                    () => turnstileForm.reset({ siteKey: "", secretKey: "" }),
                  )
                }
              >
                清除配置
              </Button>
            )}
          </div>
        </div>
      </ServiceCard>

      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-fg)]">Mizar 与 DAK 生态集成</h2>
          <p className="text-xs text-[var(--color-fg-mid)]">
            这些集成由配套客户端发起配对，不需要在这里填写凭据。
          </p>
        </div>
        <div className="grid gap-3">
          {ecosystem.map((card) => (
            <Panel key={card.key} contentClassName="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[var(--color-fg)]">{card.title}</h3>
                  <p className="text-xs text-[var(--color-fg-mid)]">{card.description}</p>
                </div>
                <StatusPill label={card.statusLabel} tone={card.tone} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {card.entries.map((entry) =>
                  entry.href.startsWith("http") ? (
                    <ExternalLink key={entry.href} href={entry.href}>
                      {entry.label}
                    </ExternalLink>
                  ) : (
                    <Link
                      key={entry.href}
                      href={entry.href as never}
                      className="text-sm text-[var(--color-accent)] hover:underline"
                    >
                      {entry.label}
                    </Link>
                  ),
                )}
                {card.docHref.startsWith("http") ? (
                  <ExternalLink href={card.docHref}>{card.docLabel}</ExternalLink>
                ) : (
                  <Link
                    href={card.docHref as never}
                    className="text-sm text-[var(--color-fg-mid)] hover:underline"
                  >
                    {card.docLabel}
                  </Link>
                )}
              </div>
            </Panel>
          ))}
        </div>
      </section>
    </div>
  );
}
