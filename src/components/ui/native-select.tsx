import { cn } from "@/lib/utils";
import { fieldClass } from "./input";

/** Native <select> styled like Input, with a chevron (no JS, works in server-rendered forms). */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select className={cn(fieldClass, "h-12 cursor-pointer appearance-none pr-10", className)} {...props} />
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        className="pointer-events-none absolute top-1/2 right-3.5 size-3.5 -translate-y-1/2"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
  );
}

export function Checkbox({ className, label, ...props }: React.ComponentProps<"input"> & { label: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
      <input
        type="checkbox"
        className={cn("mt-0.5 size-5 shrink-0 cursor-pointer accent-spark", className)}
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
