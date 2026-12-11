"use client";
import type { ReactNode } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/types/action";

/** Pairing actions return a confirmed result before navigation; redirect exceptions are not success evidence. */
export function PairingForm({
  action,
  children,
  className,
}: {
  action: (form: FormData) => Promise<ActionResult<{ redirectTo: string }>>;
  children: ReactNode;
  className?: string;
}) {
  return (
    <form
      className={className}
      action={async (form) => {
        const result = await action(form);
        if (result.success) window.location.assign(result.data.redirectTo);
        else toast.error(result.error.message);
      }}
    >
      {children}
    </form>
  );
}
