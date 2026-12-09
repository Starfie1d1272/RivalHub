"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";

export interface FilePickerProps {
  id?: string;
  label?: string;
  /** Comma separated `accept` list forwarded to the native input. */
  accept?: string;
  /** Format and size guidance shown under the control. */
  hint?: string;
  buttonLabel?: string;
  emptyLabel?: string;
  disabled?: boolean;
  /** Render a thumbnail for image selections; the object URL is always released. */
  preview?: boolean;
  value: File | null;
  onChange: (file: File | null) => void;
  className?: string;
}

/**
 * Presentational picker only: every caller keeps its own upload timing and
 * validation. The native control stays hidden so the visible affordance is
 * always the Chinese button.
 */
export function FilePicker({
  id,
  label,
  accept,
  hint,
  buttonLabel = "选择文件",
  emptyLabel = "还没有选择文件",
  disabled = false,
  preview = false,
  value,
  onChange,
  className,
}: FilePickerProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);

  // The object URL is an external resource, so it is created and released in
  // one effect instead of during render, and it stays paired with the file it
  // was created from so a newer selection never shows the previous image.
  const [previewImage, setPreviewImage] = useState<{ file: File; url: string } | null>(null);
  const eligible = Boolean(preview && value && value.type.startsWith("image/"));

  useEffect(() => {
    if (!eligible || !value) return;
    const url = URL.createObjectURL(value);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 预览地址是外部资源，只能在副作用里创建后再同步给渲染。
    setPreviewImage({ file: value, url });
    return () => URL.revokeObjectURL(url);
  }, [eligible, value]);

  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <Label
          htmlFor={inputId}
          className="block text-xs font-medium text-[var(--color-fg-secondary)]"
        >
          {label}
        </Label>
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          // Clearing the value lets the same file be picked again.
          event.target.value = "";
          onChange(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          {buttonLabel}
        </Button>
        <span className="min-w-0 break-all text-sm text-[var(--color-fg-mid)]">
          {value ? value.name : emptyLabel}
        </span>
      </div>
      {eligible && previewImage?.file === value && (
        <Image
          src={previewImage.url}
          alt="已选图片预览"
          width={64}
          height={64}
          unoptimized
          className="h-16 w-auto rounded-sm border border-[var(--color-border)] bg-[var(--color-panel-low)] p-2"
        />
      )}
      {hint && <p className="text-xs text-[var(--color-fg-mid)]">{hint}</p>}
    </div>
  );
}
