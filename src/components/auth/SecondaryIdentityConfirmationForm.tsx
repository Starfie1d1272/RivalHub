"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { confirmSecondaryEmailIdentity } from "@/actions/identity";
import { Button } from "@/components/ui/button";
import { ErrorCode } from "@/lib/errors";
import { withRegistrationReturnPath } from "@/lib/registrations/return-path";
import type { ActionError } from "@/types/action";

export function SecondaryIdentityConfirmationForm({
  token,
  requestId,
  returnTo,
}: {
  token: string;
  requestId: string;
  returnTo?: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<ActionError | null>(null);

  function confirm() {
    startTransition(async () => {
      const result = await confirmSecondaryEmailIdentity({
        token,
        requestId,
        returnTo,
      });
      if (!result.success) {
        setFailure(result.error);
        return;
      }
      window.location.assign(result.data.redirectTo);
    });
  }

  if (failure) {
    const needsLogin = failure.code === ErrorCode.UNAUTHORIZED;
    const securityHref = withRegistrationReturnPath("/settings/security", returnTo);
    const loginHref = returnTo ? `/login?${new URLSearchParams({ next: securityHref })}` : "/login";
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-[var(--color-fg-mid)]">
          {needsLogin
            ? "请登录发起绑定的 RivalHub 账号，再从邮件重新打开此链接。"
            : failure.message}
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href={(needsLogin ? loginHref : securityHref) as never} prefetch={false}>
            {needsLogin ? "去登录" : "查看当前账号"}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <Button type="button" className="w-full" onClick={confirm} disabled={pending}>
      {pending ? "验证中…" : "验证并继续"}
    </Button>
  );
}
