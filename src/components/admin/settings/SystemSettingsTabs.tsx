"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface SystemSettingsTab {
  value: string;
  label: string;
  content: ReactNode;
}

/**
 * The active tab lives in the URL so the server renders tab-specific facts:
 * only `/admin/settings?tab=backup` pays for the remote release manifest.
 */
export function SystemSettingsTabs({
  tabs,
  defaultTab,
}: {
  tabs: SystemSettingsTab[];
  defaultTab: string;
}) {
  const router = useRouter();
  const active = tabs.some((tab) => tab.value === defaultTab) ? defaultTab : tabs[0]?.value;

  return (
    <Tabs
      value={active}
      onValueChange={(value) =>
        router.push(`/admin/settings?tab=${encodeURIComponent(value)}` as never, { scroll: false })
      }
      className="space-y-6"
    >
      <TabsList appearance="underline" aria-label="系统管理分区">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value} className="space-y-8">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
