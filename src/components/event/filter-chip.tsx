import { cn } from "@/lib/utils";

const TONES = {
  spark: "border-spark bg-spark text-ink",
  ink: "border-foreground bg-foreground text-background",
};

/** Toggle button of a filter row. */
export function FilterChip({
  pressed,
  tone = "spark",
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "type"> & { pressed: boolean; tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
        className,
        pressed ? TONES[tone] : "border-input hover:border-foreground",
      )}
      {...props}
    />
  );
}
