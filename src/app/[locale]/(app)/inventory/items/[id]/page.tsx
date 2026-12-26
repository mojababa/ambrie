import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Loader } from "@/components/ui/loader";
import { firstVariant, getItem } from "@/server/inventory/items";
import { requireWorkspaceContext } from "@/server/session";

/**
 * A material has no page of its own: its address, from before each variant
 * had one, leads to its first variant's.
 */
export default function ItemPage({
  params,
}: PageProps<"/[locale]/inventory/items/[id]">) {
  return (
    <Suspense fallback={<Loader />}>
      <ToFirstVariant params={params} />
    </Suspense>
  );
}

async function ToFirstVariant({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<never> {
  const [ctx, { id }] = await Promise.all([requireWorkspaceContext(), params]);
  const item = await getItem(ctx, id);
  if (!item) notFound();
  redirect(`/inventory/variants/${firstVariant(item).id}`);
}
