"use client";

import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 2 * 1024 * 1024;

export function VariantPhotoField({
  previewUrl,
  disabled,
  layout = "row",
  onChange,
  onClear,
  onError,
}: {
  previewUrl: string | null;
  disabled?: boolean;
  /** `row` keeps preview beside actions; `column` stacks them for side-by-side forms. */
  layout?: "row" | "column";
  onChange: (dataUrl: string) => void;
  onClear: () => void;
  onError?: (message: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const stacked = layout === "column";

  function pick(file: File | undefined) {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      onError?.("Use a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.("Variant photos must be 2 MB or smaller.");
      return;
    }
    onError?.(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") onChange(reader.result);
    };
    reader.onerror = () => onError?.("Could not read that image.");
    reader.readAsDataURL(file);
  }

  return (
    <div className={cn("space-y-2", stacked && "w-28 shrink-0")}>
      <span className="text-sm font-medium">Photo</span>
      <div
        className={cn(
          "flex gap-3",
          stacked ? "flex-col items-stretch" : "items-start",
        )}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40 transition-colors hover:bg-muted/70 disabled:pointer-events-none disabled:opacity-50",
            stacked ? "aspect-square w-full" : "size-20",
          )}
          aria-label={previewUrl ? "Replace photo" : "Choose photo"}
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local /uploads or data URL
            <img src={previewUrl} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-6 text-muted-foreground" aria-hidden="true" />
          )}
        </button>
        <div className={cn("flex gap-2", stacked ? "flex-col" : "flex-wrap")}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className={stacked ? "w-full" : undefined}
            onClick={() => inputRef.current?.click()}
          >
            {previewUrl ? "Replace" : "Choose"}
          </Button>
          {previewUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              className={stacked ? "w-full" : undefined}
              onClick={() => {
                onError?.(null);
                onClear();
              }}
            >
              <X className="size-4" aria-hidden="true" />
              Remove
            </Button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={disabled}
            onChange={(event) => {
              pick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">JPEG, PNG, WebP · 2 MB</p>
    </div>
  );
}
