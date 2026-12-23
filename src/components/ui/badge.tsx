import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/** Small pill. A status must always carry text (and ideally a shape), never only a color. */
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-2.5 py-1 text-xs leading-none font-medium whitespace-nowrap tabular-nums [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border border-input text-foreground",
        muted: "border border-border text-muted-foreground",
        soft: "bg-spark-soft text-spark-soft-foreground",
        destructive: "border border-destructive text-destructive",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
