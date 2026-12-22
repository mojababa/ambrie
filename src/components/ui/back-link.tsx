import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

import { buttonVariants } from "./button";

/** The way back to the page above this one, at the top of the page. */
export function BackLink({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        buttonVariants({ variant: "text" }),
        "-my-space-2 -ml-space-1 self-start",
        className,
      )}
      {...props}
    >
      <ArrowLeft aria-hidden />
      {children}
    </Link>
  );
}
