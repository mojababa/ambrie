import Link from "next/link";
import { useTranslations } from "next-intl";

import { EmptyStateInline } from "@/components/ui/empty-state";
import { Panel, PanelRow, panelRowStyle } from "@/components/ui/panel";
import { panelListStyle } from "@/components/ui/styles";
import type { MadeProject } from "@/server/projects/projects";

/** The projects started from a pattern, each with its status. */
export function MadeProjects({
  projects,
  archived,
}: {
  projects: MadeProject[];
  /** Whether the pattern is: no project can be started from it then. */
  archived: boolean;
}) {
  const t = useTranslations();
  return (
    <Panel title={t("Patterns.madeFrom.title")}>
      {projects.length ? (
        <ul className={panelListStyle}>
          {projects.map(({ id, name, status }) => (
            <li key={id}>
              <Link href={`/projects/${id}`} className={panelRowStyle}>
                <PanelRow
                  name={name}
                  details={t(`Projects.statuses.${status}`)}
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyStateInline>
          {t(
            archived
              ? "Patterns.madeFrom.noneArchived"
              : "Patterns.madeFrom.none",
          )}
        </EmptyStateInline>
      )}
    </Panel>
  );
}
