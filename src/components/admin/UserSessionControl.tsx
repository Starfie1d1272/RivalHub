"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { revokeUserSessions as telemetry_revokeUserSessions } from "@/actions/session-management";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { observeAction } from "@/lib/telemetry/client";

const revokeUserSessions = observeAction(
  "session-management.revokeUserSessions",
  telemetry_revokeUserSessions,
);

export function UserSessionControl({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="ghost">
          退出旧登录
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>退出该用户的所有登录</DialogTitle>
          <DialogDescription>用户需要重新登录。</DialogDescription>
        </DialogHeader>
        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const result = await revokeUserSessions({ userId });
              if (!result.success) {
                toast.error(result.error.message);
                return;
              }
              toast.success("已退出该用户的所有登录");
              setOpen(false);
            });
          }}
        >
          {pending ? "处理中…" : "确认退出所有登录"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
