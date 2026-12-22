import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const variants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-space-2 rounded-pill border-[1.5px] border-transparent text-label whitespace-nowrap transition-[color,background-color,border-color,scale] duration-motion-fast ease-settle select-none motion-safe:active:not-aria-[haspopup]:scale-press-scale disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        /** The view's one main action: no more than one per view. */
        default:
          "bg-action text-action-on hover:bg-[color-mix(in_oklab,var(--action),var(--ink)_8%)]",
        /** The quieter actions beside it. */
        outline:
          "border-ink text-ink hover:bg-surface-track aria-expanded:bg-surface-track",
        /** Low-weight actions, without a box. */
        text: "text-pink-deep hover:text-ink aria-expanded:text-ink",
        destructive: "border-error text-error hover:bg-error-bg",
      },
      size: {
        default: "min-h-control px-space-5",
        lg: "min-h-control-lg px-space-6",
        icon: "size-control",
      },
    },
    compoundVariants: [
      { variant: "text", size: ["default", "lg"], class: "px-space-1" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/** A button's look, for links and labels that act as one. */
function buttonVariants(props?: Parameters<typeof variants>[0]) {
  return cn(variants(props));
}

function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof variants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(variants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
