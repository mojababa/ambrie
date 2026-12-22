import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { cardStyle, itemLinkStyle } from "@/components/ui/styles";
import type { Currency } from "@/lib/currencies";
import { startOfDay } from "@/lib/dates";
import { fromMinorUnits, moneyFormat } from "@/lib/money";
import { cn } from "@/lib/utils";
import { hoursAndMinutes } from "@/lib/work-time";
import type { ProjectMargin } from "@/server/finances/reports";

/**
 * The projects sold in a period: what each earned over its materials, and
 * per hour worked on it.
 */
export function ProjectMargins({
  projects,
  currency,
}: {
  projects: ProjectMargin[];
  currency: Currency;
}) {
  const t = useTranslations("Finances.reports");
  const tTimer = useTranslations("Projects.timer");
  const format = useFormatter();
  const money = (amount: number, signed = false) =>
    format.number(fromMinorUnits(amount, currency), {
      ...moneyFormat(currency),
      ...(signed && { signDisplay: "exceptZero" as const }),
    });

  return (
    <div className={cn(cardStyle, "overflow-x-auto")}>
      <table className="w-full min-w-max text-left text-small">
        <thead className="text-ink-muted">
          <tr className="border-b">
            <th className="px-space-4 py-space-3 font-medium">
              {t("project")}
            </th>
            <th className="px-space-4 py-space-3 text-right font-medium">
              {t("price")}
            </th>
            <th className="px-space-4 py-space-3 text-right font-medium">
              {t("materialCost")}
            </th>
            <th className="px-space-4 py-space-3 text-right font-medium">
              {t("margin")}
            </th>
            <th className="px-space-4 py-space-3 text-right font-medium">
              {t("timeWorked")}
            </th>
            <th className="px-space-4 py-space-3 text-right font-medium">
              {t("hourlyRate")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {projects.map((project) => (
            <tr key={project.id}>
              <td className="px-space-4 py-space-3">
                <Link
                  href={`/projects/${project.id}`}
                  className={itemLinkStyle}
                >
                  {project.name}
                </Link>
                <span className="block text-caption text-ink-muted">
                  {t("soldOn", {
                    date: format.dateTime(startOfDay(project.soldOn), {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    }),
                  })}
                </span>
              </td>
              <td className="px-space-4 py-space-3 text-right tabular-nums">
                {money(project.price)}
              </td>
              <td className="px-space-4 py-space-3 text-right tabular-nums">
                {money(project.materialCost)}
              </td>
              <td className="px-space-4 py-space-3 text-right font-medium tabular-nums">
                {money(project.margin, true)}
              </td>
              <td className="px-space-4 py-space-3 text-right tabular-nums">
                {project.workedMs
                  ? tTimer("total", hoursAndMinutes(project.workedMs))
                  : t("noTimeWorked")}
              </td>
              <td className="px-space-4 py-space-3 text-right tabular-nums">
                {project.hourlyRate === null
                  ? t("noHourlyRate")
                  : t("perHour", {
                      amount: money(project.hourlyRate, true),
                    })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
