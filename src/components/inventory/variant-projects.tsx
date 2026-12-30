import { useTranslations } from "next-intl";

import { ContinueTo } from "@/components/projects/continue-to";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { Panel, PanelRow, panelRowStyle } from "@/components/ui/panel";
import { panelListStyle } from "@/components/ui/styles";
import type { ReservingProject } from "@/server/projects/materials";

import { useFormatAmount, type AmountMeasure } from "./use-format-amount";

/**
 * The projects using a variant, each with how much it reserves, and the way
 * to where work on it stopped.
 */
export function VariantProjects({
  projects,
  measure,
}: {
  projects: ReservingProject[];
  /** The variant's item's. */
  measure: AmountMeasure;
}) {
  const t = useTranslations();
  const formatAmount = useFormatAmount();
  return (
    <Panel title={t("Inventory.projects.title")}>
      <p className="text-small text-ink-muted">
        {t("Inventory.projects.hint")}
      </p>
      {projects.length ? (
        <ul className={panelListStyle}>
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
