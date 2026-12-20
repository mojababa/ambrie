import { cn } from "@/lib/utils";

const tones = {
  /** Running low. */
  low: "bg-low-stock-bg px-2.5 py-0.5 text-xs font-semibold",
  /** Any other state. */
  calm: "bg-calm-bg px-space-3 py-space-1 text-caption font-medium",
};

/** A thing's state in a word or two, beside its name. */
function Pill({
  tone,
  className,
  ...props
}: React.ComponentProps<"span"> & { tone: keyof typeof tones }) {
  return (
    <span
      data-slot="pill"
      className={cn(
        "inline-block shrink-0 rounded-pill text-ink",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export { Pill };
