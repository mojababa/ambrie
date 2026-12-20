import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/** An icon-only button, named by `label` (also its tooltip). */
export function IconButton({
  icon: Icon,
  label,
  ...button
}: { icon: LucideIcon; label: string } & React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      variant="text"
      size="icon"
      aria-label={label}
      title={label}
      {...button}
    >
      <Icon aria-hidden />
    </Button>
  );
}
