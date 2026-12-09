"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  uploadSeasonLogo as telemetry_uploadSeasonLogo,
  removeSeasonLogo as telemetry_removeSeasonLogo,
} from "@/actions/season-public-info";
import { EventLogo } from "@/components/season/EventLogo";
import { Button } from "@/components/ui/button";
import { FilePicker } from "@/components/rivalhub";
import { useClientReady } from "@/components/rivalhub/useClientReady";
import { SUPPORTED_IMAGE_TYPES, LOGO_MAX_BYTES } from "@/lib/config/upload-limits";
import { observeAction } from "@/lib/telemetry/client";

const uploadSeasonLogo = observeAction(
  "season-public-info.uploadSeasonLogo",
  telemetry_uploadSeasonLogo,
);
const removeSeasonLogo = observeAction(
  "season-public-info.removeSeasonLogo",
  telemetry_removeSeasonLogo,
);

export function SeasonLogoEditor({
  seasonId,
  logoUrl,
}: {
  seasonId: string;
  logoUrl: string | null;
}) {
  const ready = useClientReady();
  const router = useRouter();
  const [currentUrl, setCurrentUrl] = useState(logoUrl);
  const [selected, setSelected] = useState<File | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--color-fg-mid)]">
        用于公开赛事展示与 Mizar。上传 JPG、PNG 或 WebP 图片，最大 1 MB。
      </p>
      <EventLogo logoUrl={currentUrl} />
      {!currentUrl && <p className="text-sm text-[var(--color-fg-dim)]">尚未上传赛事 Logo</p>}
      <FilePicker
        label={currentUrl ? "更换赛事 Logo" : "上传赛事 Logo"}
        accept={SUPPORTED_IMAGE_TYPES.join(",")}
        buttonLabel={currentUrl ? "选择新的 Logo" : "选择 Logo 图片"}
        hint="支持 JPG、PNG 或 WebP，大小不超过 1 MB；选择后立即上传。"
        disabled={!ready || pending}
        value={selected}
        onChange={(file) => {
          setSelected(file);
          if (!file) return;
          if (
            !file.size ||
            file.size > LOGO_MAX_BYTES ||
            !(SUPPORTED_IMAGE_TYPES as readonly string[]).includes(file.type)
          ) {
            toast.error("请选择非空的 JPG、PNG 或 WebP 图片，最大 1 MB。");
            return;
          }
          const form = new FormData();
          form.set("file", file);
          startTransition(async () => {
            const result = await uploadSeasonLogo(seasonId, form);
            if (!result.success) {
              toast.error(result.error.message);
              return;
            }
            setCurrentUrl(result.data.logoUrl);
            setSelected(null);
            toast.success("赛事 Logo 已更新");
            router.refresh();
          });
        }}
      />
      {pending && (
        <p role="status" className="text-sm">
          正在更新赛事 Logo…
        </p>
      )}
      {currentUrl && (
        <Button
          type="button"
          variant="outline"
          disabled={!ready || pending}
          onClick={() =>
            startTransition(async () => {
              const result = await removeSeasonLogo(seasonId);
              if (!result.success) {
                toast.error(result.error.message);
                return;
              }
              setCurrentUrl(null);
              toast.success("赛事 Logo 已移除");
              router.refresh();
            })
          }
        >
          移除赛事 Logo
        </Button>
      )}
    </div>
  );
}
