"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { saveAdminBrand, setPublicRegistration, uploadAdminLogo } from "@/actions/admin-settings";
import { Panel, StatusPill } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface HealthLightView {
  key: string;
  label: string;
  tone: "success" | "warn" | "danger" | "neutral";
  summary: string;
  action: { label: string; href: string } | null;
}

export interface OverviewSiteTabProps {
  health: HealthLightView[];
  brand: {
    name: string;
    shortName: string;
    description: string;
    logoUrl: string | null;
    managedByEnv: boolean;
  };
  publicRegistrationEnabled: boolean;
  smtpConfigured: boolean;
  smtpTested: boolean;
}

interface BrandFormValues {
  organizationName: string;
  organizationShortName: string;
  siteDescription: string;
}

const TONE_LABELS = {
  success: "正常",
  warn: "需要关注",
  danger: "需要处理",
  neutral: "未知",
} as const;

/**
 * The preview only ever renders a local object URL or a stored public asset
 * path; anything else is dropped instead of being handed to the DOM.
 */
const PREVIEW_URL_PATTERN =
  /^(?:blob:|\/api\/assets\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{64})$/;

function safePreviewUrl(value: string | null): string | null {
  return value !== null && PREVIEW_URL_PATTERN.test(value) ? value : null;
}

export function OverviewSiteTab({
  health,
  brand,
  publicRegistrationEnabled,
  smtpConfigured,
  smtpTested,
}: OverviewSiteTabProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [registrationEnabled, setRegistrationEnabled] = useState(publicRegistrationEnabled);

  const form = useForm<BrandFormValues>({
    defaultValues: {
      organizationName: brand.name,
      organizationShortName: brand.shortName,
      siteDescription: brand.description,
    },
  });

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function handleLogoChange(file: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    previewRef.current = url;
    setLogoFile(file);
    setLogoPreview(url);
  }

  function saveBrand(values: BrandFormValues) {
    startTransition(async () => {
      try {
        const saved = await saveAdminBrand(values);
        if (!saved.success) {
          toast.error(saved.error.message);
          return;
        }
        if (logoFile) {
          const formData = new FormData();
          formData.set("file", logoFile);
          const uploaded = await uploadAdminLogo(formData);
          if (!uploaded.success) {
            toast.error(uploaded.error.message);
            return;
          }
          setLogoFile(null);
        }
        toast.success("组织品牌已保存。");
        router.refresh();
      } catch {
        toast.error("保存失败，请刷新页面后重试。");
      }
    });
  }

  function toggleRegistration(next: boolean) {
    setRegistrationEnabled(next);
    startTransition(async () => {
      try {
        const result = await setPublicRegistration(next);
        if (!result.success) {
          setRegistrationEnabled(!next);
          toast.error(result.error.message);
          return;
        }
        toast.success(next ? "已开放公众自助注册。" : "已关闭公众自助注册。");
        router.refresh();
      } catch {
        setRegistrationEnabled(!next);
        toast.error("保存失败，请刷新页面后重试。");
      }
    });
  }

  const shownLogo = safePreviewUrl(logoPreview ?? brand.logoUrl);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">网站健康</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {health.map((light) => (
            <Panel key={light.key} contentClassName="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-[var(--color-fg)]">{light.label}</p>
                <StatusPill label={TONE_LABELS[light.tone]} tone={light.tone} />
              </div>
              <p className="text-sm text-[var(--color-fg-mid)]">{light.summary}</p>
              {light.action && (
                <Button size="sm" variant="outline" asChild>
                  <Link href={light.action.href as never}>{light.action.label}</Link>
                </Button>
              )}
            </Panel>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-fg)]">组织品牌</h2>
          <p className="text-xs text-[var(--color-fg-mid)]">
            这些内容会显示在网站标题、页脚与对外分享卡片上。
          </p>
        </div>
        <Panel contentClassName="space-y-4 p-4">
          {brand.managedByEnv && (
            <p className="text-sm text-[var(--color-warn)]">
              品牌配置已由部署环境接管，请在服务器环境变量中修改；本页不会覆盖它。
            </p>
          )}
          <form onSubmit={form.handleSubmit(saveBrand)} className="space-y-4">
            <div>
              <Label
                htmlFor="organization-name"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                组织名称
              </Label>
              <Input
                id="organization-name"
                disabled={brand.managedByEnv}
                {...form.register("organizationName", { required: true })}
              />
            </div>
            <div>
              <Label
                htmlFor="organization-short-name"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                简称（用于标题与页脚）
              </Label>
              <Input
                id="organization-short-name"
                disabled={brand.managedByEnv}
                {...form.register("organizationShortName", { required: true })}
              />
            </div>
            <div>
              <Label
                htmlFor="site-description"
                className="mb-1.5 block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                网站描述（可选）
              </Label>
              <Textarea
                id="site-description"
                rows={3}
                disabled={brand.managedByEnv}
                {...form.register("siteDescription")}
              />
            </div>
            <div className="space-y-2">
              <Label
                htmlFor="site-logo"
                className="block text-xs font-medium text-[var(--color-fg-secondary)]"
              >
                站点 Logo（可选，JPG / PNG / WebP）
              </Label>
              <Input
                id="site-logo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={brand.managedByEnv}
                onChange={(event) => handleLogoChange(event.target.files?.[0] ?? null)}
              />
              {shownLogo && (
                // eslint-disable-next-line @next/next/no-img-element -- 预览使用本地对象地址或站内资源地址，不需要图片优化。
                <img
                  src={shownLogo}
                  alt="站点 Logo 预览"
                  className="h-16 w-auto rounded-sm border border-[var(--color-border)] bg-[var(--color-panel-low)] p-2"
                />
              )}
            </div>
            <Button type="submit" disabled={pending || brand.managedByEnv}>
              保存品牌设置
            </Button>
          </form>
        </Panel>
      </section>

      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--color-fg)]">公众自助注册</h2>
          <p className="text-xs text-[var(--color-fg-mid)]">
            关闭后，登录页不再显示注册入口，新成员只能通过管理员邀请加入。
          </p>
        </div>
        <Panel contentClassName="space-y-3 p-4">
          <label className="flex items-start gap-2 text-sm text-[var(--color-fg)]">
            <input
              type="checkbox"
              className="mt-1"
              checked={registrationEnabled}
              disabled={pending}
              onChange={(event) => toggleRegistration(event.target.checked)}
            />
            <span>允许任何人自行注册账号</span>
          </label>
          {!smtpConfigured && (
            <p className="text-sm text-[var(--color-warn)]">
              还没有配置发信邮件：注册需要邮箱验证，现在开放注册会导致新账号无法完成验证。
              <Link
                href="/admin/settings?tab=services"
                className="ml-1 text-[var(--color-accent)] hover:underline"
              >
                去配置邮件
              </Link>
            </p>
          )}
          {smtpConfigured && !smtpTested && (
            <p className="text-sm text-[var(--color-warn)]">
              发信邮件还没有成功实测过，建议先
              <Link
                href="/admin/settings?tab=services"
                className="mx-1 text-[var(--color-accent)] hover:underline"
              >
                发送一封测试邮件
              </Link>
              再开放注册。
            </p>
          )}
        </Panel>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-fg)]">密码管理</h2>
        <Panel contentClassName="p-4 text-sm text-[var(--color-fg-mid)]">
          管理员账号使用本站的邮箱和密码。请前往个人设置修改密码，权限变更会在下一次请求中从当前数据库事实读取。
        </Panel>
      </section>
    </div>
  );
}
