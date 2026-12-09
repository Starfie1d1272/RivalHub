import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { io } from "next/cache";

import { PageHeader, PageLayout } from "@/components/rivalhub";
import { RestoreWizard } from "@/components/setup/RestoreWizard";
import { resolveSetupAccess } from "@/lib/setup/access";

export const metadata: Metadata = {
  title: "从备份恢复",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function SetupRestorePage() {
  // The access facts are read per request; never bake them into a prerender.
  await io();
  const access = await resolveSetupAccess();
  if (access.status !== "unclaimed") redirect("/setup");

  return (
    <PageLayout variant="narrow" className="space-y-6">
      <PageHeader
        title="从备份恢复已有网站"
        description="恢复会在一个全新的空数据库中执行，完成后本站直接进入已初始化状态。"
      />
      <RestoreWizard />
      <p className="text-sm text-[var(--color-fg-mid)]">
        想创建全新赛事网站？
        <Link href="/setup" className="ml-1 text-[var(--color-accent)] hover:underline">
          返回初始化向导
        </Link>
      </p>
    </PageLayout>
  );
}
