"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { confirmEmailVerification } from "@/actions/auth-confirmation";
import { Button } from "@/components/ui/button";

interface Props {
  flow: "signup" | "reverify";
  token: string;
  next?: string;
}

export function EmailConfirmationForm({ flow, token, next }: Props) {
  const [isPending, startTransition] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);

  function submit() {
    startTransition(async () => {
      const result = await confirmEmailVerification(flow, token, next);
      if (!result.success) {
        setFailure(result.error.message);
        return;
      }
      window.location.assign(result.data.redirectTo);
    });
  }

  if (failure) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--color-fg-mid)]">{failure}</p>
        <Link
          href="/login"
          className="inline-flex text-sm underline hover:text-[var(--color-accent)]"
        >
          返回登录
        </Link>
      </div>
    );
  }

  return (
    <Button type="button" className="w-full" onClick={submit} disabled={isPending}>
      {isPending ? "确认中…" : "确认邮箱"}
    </Button>
  );
}
