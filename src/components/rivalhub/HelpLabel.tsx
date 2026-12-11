import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function HelpLabel({
  children,
  help,
  className,
}: {
  children: ReactNode;
  help?: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex max-w-full items-center", className)}>
      <span className="min-w-0">{children}</span>
      {help && (
        <span className="absolute left-full top-1/2 ml-1 -translate-y-1/2 leading-none">
          {help}
        </span>
      )}
    </span>
  );
}
