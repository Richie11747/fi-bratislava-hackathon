import * as React from "react";
import { cn } from "@/lib/utils";

/** States: default, focus (global ring), invalid (aria-invalid → 2px destructive), disabled (muted). */
export const fieldClass =
  "w-full min-w-0 rounded-sm border border-input bg-card px-3.5 text-[15px] text-foreground transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:rounded-full border aria-invalid:border-destructive";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldClass,
        "h-12 file:mr-3 file:border-0 file:bg-transparent file:font-semibold file:text-foreground",
        type === "file" && "py-3",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
