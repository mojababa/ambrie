import { CircleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const tones = {
  /** A warning: what may run short, or doesn't add up. */
  low: { box: "bg-low-stock-bg", icon: "text-ink" },
  /** Gentle information, its words alone. */
  calm: { box: "bg-calm-bg", icon: null },
  /** Something didn't work: say what, and what to do about it. */
  error: { box: "border-l-4 border-error bg-error-bg", icon: "text-error" },
};

/**
 * A message that stays on the page. Assistive technology reads an error at
 * once, and the others when it's idle.
 */
function Notice({
  tone,
  icon: Icon = CircleAlert,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "role"> & {
  tone: keyof typeof tones;
  /** Its icon, for a warning or an error about something in particular. */
  icon?: LucideIcon;
  /** The one thing to do about it: a `NoticeAction`. */
  action?: ReactNode;
}) {
  const { box, icon: iconColor } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      data-slot="notice"
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-space-4 py-3.5 text-small text-ink",
        box,
        className,
      )}
      {...props}
    >
      {iconColor && (
        <Icon
          aria-hidden
          className={cn("mt-px size-4.5 shrink-0", iconColor)}
        />
      )}
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {action}
    </div>
  );
}

/** What to do about an error, at the end of its notice, e.g. "Try again". */
function NoticeAction({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        // 44px to tap, without making the notice taller.
        "-my-3 min-h-control shrink-0 cursor-pointer font-semibold text-error underline underline-offset-4",
        className,
      )}
      {...props}
    />
  );
}

export { Notice, NoticeAction };
