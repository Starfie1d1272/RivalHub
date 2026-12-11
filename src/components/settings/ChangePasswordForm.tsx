"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { changeUserPassword } from "@/actions/account";
import { Field } from "@/components/rivalhub";
import { Button } from "@/components/ui/button";
import {
  isPasswordPolicySatisfied,
  MIN_PASSWORD_LENGTH,
  PASSWORD_POLICY_MESSAGE,
} from "@/lib/config/auth-config";

export function ChangePasswordForm() {
  const router = useRouter();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPending, startTransition] = useTransition();
  const [recoveryGuidance, setRecoveryGuidance] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!isPasswordPolicySatisfied(newPassword)) {
      toast.error(PASSWORD_POLICY_MESSAGE);
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("两次输入的新密码不一致");
      return;
    }

    startTransition(async () => {
      let committed = false;
      try {
        const result = await changeUserPassword(oldPassword, newPassword);
        if (result.success) {
          committed = true;
          toast.success("密码已更新，所有旧登录已退出，请重新登录");
          router.replace("/login");
          router.refresh();
          setOldPassword("");
          setNewPassword("");
          setConfirmPassword("");
        } else {
          toast.error(result.error.message);
        }
      } catch {
        setRecoveryGuidance(
          committed
            ? "密码更新已确认，导航未完成。请停止提交；如登录受阻，请联系平台管理员。"
            : "连接已中断。请重新登录以确认密码更新结果。",
        );
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field
        id="old-password"
        label="原密码"
        type="password"
        placeholder="输入当前密码"
        value={oldPassword}
        onChange={setOldPassword}
        autoComplete="current-password"
        required
      />
      <Field
        id="new-password"
        label="新密码"
        type="password"
        placeholder={`至少 ${MIN_PASSWORD_LENGTH} 位`}
        value={newPassword}
        onChange={setNewPassword}
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
      />
      <Field
        id="confirm-password"
        label="确认新密码"
        type="password"
        placeholder="再次输入新密码"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        required
        minLength={MIN_PASSWORD_LENGTH}
      />
      <p className="text-xs text-[var(--color-fg-mid)]">{PASSWORD_POLICY_MESSAGE}。</p>
      {recoveryGuidance && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {recoveryGuidance}
        </p>
      )}
      <Button
        type="submit"
        variant="outline"
        className="w-full"
        disabled={isPending || recoveryGuidance !== null}
      >
        {isPending ? "更新中…" : "更新密码"}
      </Button>
    </form>
  );
}
