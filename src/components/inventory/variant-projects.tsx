import { useTranslations } from "next-intl";

import { ContinueTo } from "@/components/projects/continue-to";
import { EmptyStateInline } from "@/components/ui/empty-state";
import type { ItemUnit } from "@/lib/units";
import type { ReservingProject } from "@/server/projects/materials";

import { Panel, PanelRow, panelRowStyle } from "./panel";

/**
 * The projects using a variant, each with how much it reserves, and the way
 * to where work on it stopped.
 */
export function VariantProjects({
  projects,
  unit,
  className,
}: {
  projects: ReservingProject[];
  unit: ItemUnit;
  className?: string;
}) {
  const t = useTranslations();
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
                    quantity: t(`Inventory.units.${unit}`, {
                      count: project.quantity,
                    }),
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
