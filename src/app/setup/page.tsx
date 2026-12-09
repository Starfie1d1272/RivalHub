import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { io } from "next/cache";

import { PageHeader, PageLayout, Panel, StatusBanner } from "@/components/rivalhub";
import { SetupTokenForm } from "@/components/setup/SetupTokenForm";
import { SetupWizard } from "@/components/setup/SetupWizard";
import { resolveSetupAccess } from "@/lib/setup/access";
import { isSetupTokenConfigured } from "@/lib/setup/session";
import { readSetupWizardState } from "@/lib/setup/state";

export const metadata: Metadata = {
  title: "初始化实例",
  robots: { index: false, follow: false },
};

// The wizard waits on request-scoped cookies and query parameters.
export const instant = false;

const CHOICE_CARD_CLASS =
  "block rounded-sm border border-[var(--color-border)] p-3 hover:border-[var(--color-accent)]";

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; error?: string; mode?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  const mode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  // The token is exchanged by a route handler because cookies cannot be set
  // while rendering; the handler redirects back to a clean URL.
  if (token) redirect(`/api/setup/session?token=${encodeURIComponent(token)}` as never);

  // The setup state machine is read per request; never bake it into a prerender.
  await io();
  const access = await resolveSetupAccess();

  if (access.status === "locked") {
    return (
      <PageLayout variant="narrow" className="space-y-6">
        <PageHeader title="初始化已完成" description="本站已经完成初始化，向导已永久锁定。" />
        <Panel>
          <p className="text-sm text-[var(--color-fg-mid)]">
            如果需要新增管理员，请登录后使用管理员邀请码。
          </p>
          <Link
            href="/login"
            className="mt-4 inline-block text-sm text-[var(--color-accent)] hover:underline"
          >
            前往登录
          </Link>
        </Panel>
      </PageLayout>
    );
  }

  if (access.status === "unavailable") {
    return (
      <PageLayout variant="narrow" className="space-y-6">
        <PageHeader title="初始化暂时不可用" />
        <Panel>
          <p className="text-sm text-[var(--color-fg-mid)]">
            站点配置读取失败，请稍后刷新重试；若持续失败，请检查数据库迁移是否已完成。
          </p>
        </Panel>
      </PageLayout>
    );
  }

  if (access.status === "token_required") {
    return (
      <PageLayout variant="narrow" className="space-y-6">
        <PageHeader
          title="需要一次性初始化链接"
          description="本站尚未认领，请使用安装脚本输出的一次性初始化入口打开本页。"
        />
        {params.error === "invalid_token" && (
          <StatusBanner tone="error" title="初始化链接无效或已失效" />
        )}
        {params.error === "expired_token" && (
          <StatusBanner
            tone="error"
            title="初始化链接已过期"
            sub="请在服务器上重新签发一次性初始化令牌后重新打开本页。"
          />
        )}
        {params.error === "token_used" && (
          <StatusBanner
            tone="error"
            title="一次性初始化链接已被使用"
            sub="每个令牌只能兑换一次。请在服务器上重新签发，或登录已创建的管理员账号继续。"
          />
        )}
        {params.error === "unavailable" && (
          <StatusBanner
            tone="error"
            title="初始化暂时不可用"
            sub="站点配置读取失败，请稍后刷新重试。"
          />
        )}
        <Panel contentClassName="space-y-3">
          {isSetupTokenConfigured() ? (
            <>
              <p className="text-sm text-[var(--color-fg-mid)]">
                链接形如 <code className="font-mono">/setup?token=…</code>
                ，由安装脚本在部署结束时打印。也可以直接把令牌粘贴到下面：
              </p>
              <SetupTokenForm />
              <p className="text-sm text-[var(--color-fg-mid)]">
                丢失链接时，可在服务器上重新签发一次性初始化令牌后重新打开本页。
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-[var(--color-fg-mid)]">
                本次部署没有签发一次性初始化令牌，因此网页向导未启用。请按自托管教程注册首个账号：配置
                <code className="mx-1 font-mono">RIVALHUB_OWNER_EMAIL</code>
                后，该邮箱完成邮箱验证即自动成为超级管理员。
              </p>
              <Link
                href="/login?mode=register"
                className="text-sm text-[var(--color-accent)] hover:underline"
              >
                前往注册
              </Link>
            </>
          )}
        </Panel>
      </PageLayout>
    );
  }

  if (access.status === "admin_required") {
    return (
      <PageLayout variant="narrow" className="space-y-6">
        <PageHeader
          title="继续完成初始化"
          description="本站已创建管理员账号，请登录后继续剩余步骤。"
        />
        <Panel>
          <Link
            href="/login?next=/setup"
            className="text-sm text-[var(--color-accent)] hover:underline"
          >
            使用管理员账号登录
          </Link>
        </Panel>
      </PageLayout>
    );
  }

  const state = await readSetupWizardState();

  // An unclaimed instance first chooses a branch; the wizard itself only
  // renders once that choice is in the URL.
  if (access.status === "unclaimed" && mode !== "create") {
    return (
      <PageLayout variant="narrow" className="space-y-6">
        <PageHeader
          title="初始化本站"
          description="选择创建全新赛事网站，或从加密备份恢复已有网站。"
        />
        <Panel label="选择初始化方式" contentClassName="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Link href="/setup?mode=create" className={CHOICE_CARD_CLASS}>
              <p className="text-sm font-medium text-[var(--color-fg)]">创建全新赛事网站</p>
              <p className="mt-1 text-xs text-[var(--color-fg-mid)]">
                创建首个管理员并完成基础配置；创建后「从备份恢复」入口会立即永久关闭。
              </p>
            </Link>
            <Link href="/setup/restore" className={CHOICE_CARD_CLASS}>
              <p className="text-sm font-medium text-[var(--color-fg)]">从备份恢复已有网站</p>
              <p className="mt-1 text-xs text-[var(--color-fg-mid)]">
                上传 .tar.age 或从 R2 拉取，仅在尚未创建管理员时可用。
              </p>
            </Link>
          </div>
        </Panel>
      </PageLayout>
    );
  }

  return (
    <PageLayout variant="narrow" className="space-y-6">
      <PageHeader
        title={access.status === "unclaimed" ? "初始化本站" : "继续完成初始化"}
        description={
          access.status === "unclaimed"
            ? "创建首个管理员后即可登录管理后台。"
            : `当前管理员：${access.email}`
        }
      />

      {access.status === "unclaimed" && !state.claimed && (
        <Link href="/setup" className="text-sm text-[var(--color-accent)] hover:underline">
          返回方式选择
        </Link>
      )}

      <SetupWizard state={state} />
    </PageLayout>
  );
}
