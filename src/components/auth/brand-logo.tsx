const sizes = {
  default: {
    mark: "size-16",
    title: "text-[40px]",
    demo: "mt-2 text-[17px]",
  },
  compact: {
    mark: "size-14",
    title: "text-[28px]",
    demo: "mt-1 text-[13px]",
  },
  sidebar: {
    mark: "size-10",
    title: "text-[22px]",
    demo: "mt-0.5 text-[11px]",
  },
} as const;

export function BrandLogo({
  inverted = false,
  compact = false,
  size,
  markOnly = false,
}: {
  inverted?: boolean;
  compact?: boolean;
  size?: keyof typeof sizes;
  markOnly?: boolean;
}) {
  const scale = sizes[size ?? (compact ? "compact" : "default")];

  return (
    <div
      aria-label="System Demo"
      className={`flex min-w-0 items-center gap-3 ${inverted ? "text-white" : "text-primary"} ${compact && !size && !markOnly ? "flex-row-reverse" : ""}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className={`shrink-0 ${scale.mark}`}
      >
        <rect x="4" y="4" width="18" height="18" rx="4" fill="currentColor" />
        <rect
          x="26"
          y="4"
          width="18"
          height="18"
          rx="4"
          fill="currentColor"
          opacity="0.55"
        />
        <rect
          x="4"
          y="26"
          width="18"
          height="18"
          rx="4"
          fill="currentColor"
          opacity="0.55"
        />
        <rect x="26" y="26" width="18" height="18" rx="4" fill="currentColor" />
      </svg>
      {!markOnly && (
        <div className="flex min-w-0 flex-col">
          <span
            className={`${scale.title} truncate font-black leading-[0.95] tracking-[-0.045em]`}
          >
            System
          </span>
          <span
            className={`${scale.demo} pl-1 font-medium tracking-[0.35em]`}
          >
            DEMO
          </span>
        </div>
      )}
    </div>
  );
}
