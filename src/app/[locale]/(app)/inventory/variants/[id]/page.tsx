import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FieldFacts } from "@/components/inventory/field-values";
import { ItemDialog } from "@/components/inventory/item-dialog";
import { LifecycleButtons } from "@/components/inventory/lifecycle-buttons";
import { Panel } from "@/components/inventory/panel";
import { Swatch } from "@/components/inventory/swatch";
import {
  AddVariantDialog,
  EditVariantDialog,
  type CategoryInputs,
} from "@/components/inventory/variant-dialogs";
import { VariantDots } from "@/components/inventory/variant-dots";
import { VariantPatterns } from "@/components/inventory/variant-patterns";
import { VariantProjects } from "@/components/inventory/variant-projects";
import { StockHistory, WhatsLeft } from "@/components/inventory/variant-stock";
import { BackLink } from "@/components/ui/back-link";
import { Loader } from "@/components/ui/loader";
import { Notice } from "@/components/ui/notice";
import { inventoryWidthStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { getWorkspace } from "@/server/accounts/workspaces";
import { fieldValueOptions } from "@/server/inventory/browse";
import {
  takesNewStock,
  type Item,
  type Variant,
} from "@/server/inventory/items";
import { getVariant } from "@/server/inventory/variants";
import { listVariantTransactions } from "@/server/ledger/transactions";
import { getPatternsSuggesting } from "@/server/patterns/materials";
import { getReservingProjects } from "@/server/projects/materials";
import { requireWorkspaceContext } from "@/server/session";

import { variantLifecycleAction } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.inventory");
  return { title: t("title") };
}

export default function VariantPage({
  params,
}: PageProps<"/[locale]/inventory/variants/[id]">) {
  const t = useTranslations("Inventory.item");
  return (
    <main className={cn(inventoryWidthStyle, "flex flex-col gap-space-6")}>
      <BackLink href="/inventory">{t("backToInventory")}</BackLink>
      <Suspense fallback={<Loader />}>
        <VariantDetails params={params} />
      </Suspense>
    </main>
  );
}

/** Everything about one variant, and the way to its item's others. */
async function VariantDetails({ params }: { params: Promise<{ id: string }> }) {
  const [t, ctx, { id }] = await Promise.all([
    getTranslations("Inventory"),
    requireWorkspaceContext(),
    params,
  ]);
  const [found, history, workspace, projects, patterns] = await Promise.all([
    getVariant(ctx, id),
    listVariantTransactions(ctx, id),
    getWorkspace(ctx),
    getReservingProjects(ctx, id),
    getPatternsSuggesting(ctx, id),
  ]);
  if (!found) notFound();
  const { item, variant } = found;
  const inputs = {
    fields: item.category.fields,
    suggestions: await fieldValueOptions(ctx, item.category.id),
  };

  return (
    <>
      <VariantHeader item={item} variant={variant} inputs={inputs} />

      {/* Both, when both are: Restore brings both back. */}
      {item.archived && <Notice tone="calm">{t("item.archivedNotice")}</Notice>}
      {variant.archived && (
        <Notice tone="calm">{t("variants.archivedNotice")}</Notice>
      )}
      {item.category.archived && (
        <Notice tone="calm">{t("item.categoryArchivedNotice")}</Notice>
      )}

      {/* In the order a phone shows it. In two columns, What's left stands
          beside the picture and Details: the picture takes what height they
          leave, so no gap opens under them. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-space-5 lg:grid-cols-[minmax(0,3fr)_minmax(280px,2fr)] lg:grid-rows-[minmax(240px,1fr)_auto_auto_auto_auto] lg:gap-x-space-8">
        <Swatch
          color={variant.color}
          className="h-40 w-full rounded-card-lg lg:h-auto lg:self-stretch"
        />
        <WhatsLeft
          variant={variant}
          unit={item.unit}
          currency={workspace.currency}
          categoryDefault={item.category.defaultLowStockThreshold}
          active={takesNewStock(item, variant)}
          className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
        />
        <Panel
          title={t("item.details")}
          action={<EditVariantDialog variant={variant} {...inputs} />}
          className="lg:col-start-1"
        >
          <FieldFacts
            fields={item.category.fields}
            values={variant.fieldValues}
            empty={t("item.noDetails")}
          />
        </Panel>
        <VariantProjects
          projects={projects}
          unit={item.unit}
          className={cn(
            "lg:col-start-2 lg:row-start-3 lg:self-start",
            !patterns.length && "lg:row-span-3",
          )}
        />
        <Panel title={t("variants.notes")} className="lg:col-start-1">
          {variant.notes ? (
            <p className="break-words whitespace-pre-wrap">{variant.notes}</p>
          ) : (
            <p className="text-ink-muted">{t("variants.noNotes")}</p>
          )}
        </Panel>
        {patterns.length > 0 && (
          <VariantPatterns
            patterns={patterns}
            variantId={variant.id}
            className="lg:col-start-2 lg:row-span-2 lg:row-start-4 lg:self-start"
          />
        )}
        <StockHistory
          history={history}
          unit={item.unit}
          currency={workspace.currency}
          className="lg:col-start-1"
        />
        <div className="flex flex-col gap-space-3 pt-space-3 lg:col-start-1">
          <p className="text-small text-ink-muted">{t("lifecycle.hint")}</p>
          <VariantLifecycle item={item} variant={variant} />
        </div>
      </div>
    </>
  );
}

/** "Cotton DK - Mint", its category and skein size, and the item's colours. */
function VariantHeader({
  item,
  variant,
  inputs,
}: {
  item: Item;
  variant: Variant;
  inputs: CategoryInputs;
}) {
  const t = useTranslations("Inventory");
  // Without variations, its only variant is the item.
  const simple = isSimple(item);
  const { gramsPerSkein: grams, metersPerSkein: meters } = item;
  const skeinSize =
    grams !== null && meters !== null
      ? t("item.perSkein.both", { grams, meters })
      : grams !== null
        ? t("item.perSkein.grams", { grams })
        : meters !== null && t("item.perSkein.meters", { meters });

  return (
    <header className="flex flex-col gap-space-5">
      <div className="flex flex-col gap-space-1">
        <div className="flex items-start gap-space-2">
          <h1 className="min-w-0 text-title-lg break-words">
            {simple
              ? item.name
              : `${item.name} - ${variant.name || t("unnamed")}`}
          </h1>
          <ItemDialog
            item={{
              id: item.id,
              name: item.name,
              unit: item.unit,
              gramsPerSkein: grams,
              metersPerSkein: meters,
              archived: item.archived,
            }}
            variantCount={item.variants.length}
            archivedVariantCount={
              item.variants.filter((each) => each.archived).length
            }
          />
        </div>
        <p className="text-ink-muted">
          {item.category.name}
          {skeinSize && ` · ${skeinSize}`}
        </p>
      </div>
      <VariantDots
        variants={item.variants
          .filter((each) => !each.archived)
          .map(({ id, name, color }) => ({
            id,
            color,
            label: name || (simple ? item.name : t("unnamed")),
          }))}
        currentId={variant.id}
        add={
          // Neither an archived item nor category takes new variants.
          !item.archived &&
          !item.category.archived && (
            <AddVariantDialog
              itemId={item.id}
              defaultFieldValues={variant.fieldValues}
              {...inputs}
            />
          )
        }
      />
    </header>
  );
}

/** Archive, restore and delete, saying when the whole item goes. */
function VariantLifecycle({ item, variant }: { item: Item; variant: Variant }) {
  const t = useTranslations("Inventory.lifecycle");
  const others = item.variants.filter((each) => each.id !== variant.id);
  const last = !variant.archived && others.every((each) => each.archived);
  const confirm = isSimple(item)
    ? { archive: t("confirmArchiveOnly"), delete: t("confirmDeleteOnly") }
    : last
      ? {
          archive: t("confirmArchiveLast"),
          delete: t("confirmDeleteLast", { archived: others.length }),
        }
      : { delete: t("confirmDeleteVariant") };
  return (
    <LifecycleButtons
      id={variant.id}
      archived={item.archived || variant.archived}
      action={variantLifecycleAction}
      confirmArchive={confirm.archive}
      confirmDelete={confirm.delete}
      withItem={last}
    />
  );
}

/** Whether the item has no variations: just its one, unnamed variant. */
function isSimple(item: Item) {
  return item.variants.length === 1 && !item.variants[0].name;
}
