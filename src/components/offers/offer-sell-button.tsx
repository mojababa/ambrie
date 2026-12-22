"use client";

import { useTranslations } from "next-intl";
import { startTransition } from "react";

import { MoveConfirmation } from "@/components/projects/move-confirmation";
import { ProjectFormError } from "@/components/projects/project-form-error";
import { useMoveAction } from "@/components/projects/use-move-action";
import { Button } from "@/components/ui/button";

/**
 * Sells one of an offer's finished pieces, `piece` (the one in stock
 * longest), as dragging it to Sold on the board does: the price, date
 * and buyer are asked in a dialog first.
 */
export function OfferSellButton({
  piece,
}: {
  piece: { id: string; name: string };
}) {
  const t = useTranslations("Offers.offer");
  const [state, action, pending] = useMoveAction();

  return (
    <div className="flex flex-col gap-space-2">
      <form action={action} className="flex flex-wrap items-center gap-space-3">
        <input type="hidden" name="id" value={piece.id} />
        <input type="hidden" name="to" value="sold" />
        <Button type="submit" variant="outline" disabled={pending}>
          {t("sell")}
        </Button>
        <span className="min-w-0 text-small break-words text-ink-muted">
          {t("sellHint", { name: piece.name })}
        </span>
      </form>
      {!state.confirm && <ProjectFormError code={state.error} />}
      <MoveConfirmation
        state={state}
        name={piece.name}
        pending={pending}
        confirm={(form) => startTransition(() => action(form))}
      />
    </div>
  );
}
