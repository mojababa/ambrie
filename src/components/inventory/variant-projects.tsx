import { useTranslations } from "next-intl";

import { ContinueTo } from "@/components/projects/continue-to";
import { EmptyStateInline } from "@/components/ui/empty-state";
import type { ReservingProject } from "@/server/projects/materials";

import { Panel, PanelRow, panelRowStyle } from "./panel";
import { useFormatAmount, type AmountMeasure } from "./use-format-amount";

/**
 * The projects using a variant, each with how much it reserves, and the way
 * to where work on it stopped.
 */
export function VariantProjects({
  projects,
  measure,
  className,
}: {
  projects: ReservingProject[];
  /** The variant's item's. */
  measure: AmountMeasure;
  className?: string;
}) {
  const t = useTranslations();
  const formatAmount = useFormatAmount();
  return (
    <Panel title={t("Inventory.projects.title")} className={className}>
      <p className="text-small text-ink-muted">
        {t("Inventory.projects.hint")}
      </p>
      {projects.length ? (
        <ul className="flex flex-col divide-y border-t">
          {projects.map((project) => (
            <li key={project.projectId}>
              <ContinueTo
                bookmarks={project.bookmarks}
                projectId={project.projectId}
                className={panelRowStyle}
              >
                <PanelRow
                  name={project.projectName}
                  details={t("Inventory.projects.entry", {
                    status: t(`Projects.statuses.${project.status}`),
                    quantity: formatAmount(project.quantity, measure),
                  })}
                />
              </ContinueTo>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyStateInline>{t("Inventory.projects.none")}</EmptyStateInline>
      )}
    </Panel>
  );
}
