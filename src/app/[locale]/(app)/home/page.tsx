import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";

import {
  StockLeft,
  useDueDate,
  variantLabel,
} from "@/components/app/alert-parts";
import { ContinueButton } from "@/components/home/continue-button";
import { HomeTimer } from "@/components/home/home-timer";
import { LowStockBadge } from "@/components/inventory/low-stock-badge";
import { EmptyStateInline } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Loader } from "@/components/ui/loader";
import { currencyName } from "@/lib/currencies";
import { dueSoonDays } from "@/lib/projects";
import { getWorkspace } from "@/server/accounts/workspaces";
import {
  getHome,
  type DueProject,
  type Home,
  type HomeProject,
} from "@/server/home/home";
import { requireUser, requireWorkspaceContext } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AppPages.home");
  return { title: t("title") };
}

export default async function HomePage() {
  const t = await getTranslations("AppPages");
  return (
    <main className="flex max-w-3xl flex-col gap-space-8">
      <div className="flex flex-col gap-space-2">
        <h1 className="text-title-lg">{t("home.heading")}</h1>
        <Suspense>
          <Welcome />
        </Suspense>
      </div>
      <Suspense fallback={<Loader />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Welcome() {
  const [t, format, locale] = await Promise.all([
    getTranslations("AppPages.home"),
    getFormatter(),
    getLocale(),
  ]);
  const [user, ctx] = await Promise.all([
    requireUser(),
    requireWorkspaceContext(),
  ]);
  const workspace = await getWorkspace(ctx);
  return (
    <>
      <p className="text-body-lg">{t("greeting", { name: user.name })}</p>
      <p className="text-ink-muted">
        {t("workspace", {
          workspace: workspace.name,
          currency: currencyName(workspace.currency, locale),
          example: format.number(1234.5, {
            style: "currency",
            currency: workspace.currency,
          }),
        })}
      </p>
    </>
  );
}

/**
 * What matters on opening the app: where to pick up (Continue and the
 * running timer), the sections with their counts, a new user's first
 * steps, then the projects in progress, client orders due soon and
 * supplies running low.
 */
async function Dashboard() {
  const home = await getHome(await requireWorkspaceContext());
  const settingUp = !home.setUp.inventory || !home.setUp.patterns;
  return (
    <>
      {(home.bookmarks.length > 0 || home.timer) && (
        <PickUp bookmarks={home.bookmarks} timer={home.timer} />
      )}
      <SectionTiles counts={home.counts} />
      {settingUp && <GetStarted setUp={home.setUp} />}
      <InProgress projects={home.inProgress} />
      <DueSoon projects={home.dueSoon} />
      <LowStock lowStock={home.lowStock} hasInventory={home.setUp.inventory} />
    </>
  );
}

/** A section of Home, with its heading, labelled by it as `id`. */
function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const headingId = `home-${id}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-space-3">
      <h2 id={headingId} className="text-title-md">
        {title}
      </h2>
      {children}
    </section>
  );
}

const listStyle =
  "flex flex-col divide-y rounded-card border bg-surface-card text-ink";

/** A link in running text. */
const linkStyle =
  "font-semibold text-pink-deep underline underline-offset-4 transition-colors duration-motion-fast ease-settle hover:text-ink";

/** The name of what a list item leads to. */
const itemLinkStyle =
  "font-medium break-words underline-offset-4 hover:underline";

/**
 * Where to pick up: Continue from the bookmarks, and the running timer.
 * Only when there's either.
 */
function PickUp({ bookmarks, timer }: Pick<Home, "bookmarks" | "timer">) {
  const t = useTranslations("Home");
  return (
    <section
      aria-labelledby="home-pick-up"
      className="flex flex-col gap-space-4 rounded-panel bg-pink-tint p-space-5 text-ink md:p-space-6"
    >
      <h2 id="home-pick-up" className="text-title-md">
        {t("pickUp")}
      </h2>
      <ContinueButton bookmarks={bookmarks} />
      {timer && <HomeTimer timer={timer} />}
    </section>
  );
}

/**
 * The sections as the design system's arch tiles: how many of each the
 * workspace has, leading to it.
 */
function SectionTiles({ counts }: { counts: Home["counts"] }) {
  const t = useTranslations();
  const format = useFormatter();
  const tiles = [
    {
      key: "inventory",
      href: "/inventory",
      count: counts.materials,
      description: t("Home.inventoryTile"),
    },
    {
      key: "patterns",
      href: "/patterns",
      count: counts.patterns,
      description: t("Home.patternsTile"),
    },
    {
      key: "projects",
      href: "/projects",
      count: counts.projects,
      description: t("Home.projectsTile"),
    },
  ] as const;
  return (
    <nav aria-label={t("Home.sections")}>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-space-4">
        {tiles.map((tile) => (
          <li key={tile.key} className="flex">
            <Link
              href={tile.href}
              className="flex min-h-[150px] flex-1 flex-col items-start justify-end gap-1.5 rounded-t-arch rounded-b-card border bg-surface-card p-space-5 text-ink transition-[background-color,scale] duration-motion-fast ease-settle hover:bg-surface-track motion-safe:active:scale-press-scale"
            >
              {/* The spaces keep the parts apart in the link's name. The
                  label's 17px is the design system's ArchTile's own, off
                  the type scale. */}
              <span className="font-heading text-stat">
                {format.number(tile.count)}
              </span>{" "}
              <span className="text-[17px] leading-tight font-semibold">
                {t(`AppNav.${tile.key}`)}
              </span>{" "}
              <span className="text-caption text-ink-muted">
                {tile.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A new user's first steps: adding inventory and writing up a pattern. */
function GetStarted({ setUp }: { setUp: Home["setUp"] }) {
  const t = useTranslations("Home");
  const steps = [
    {
      done: setUp.inventory,
      href: "/inventory/items/new",
      title: t("addInventory"),
      hint: t("addInventoryHint"),
    },
    {
      done: setUp.patterns,
      href: "/patterns/new",
      title: t("createPattern"),
      hint: t("createPatternHint"),
    },
  ];
  return (
    <Section id="get-started" title={t("getStarted")}>
      <p className="text-ink-muted">{t("getStartedIntro")}</p>
      <ol className={listStyle}>
        {steps.map((step) => (
          <li
            key={step.href}
            className="flex flex-col gap-0.5 px-space-4 py-space-3"
          >
            {step.done ? (
              <span className="flex items-center gap-space-2 font-medium text-ink-muted">
                <Check
                  aria-hidden
                  className="size-4 rounded-full bg-mint p-0.5 text-on-accent"
                />
                <s>{step.title}</s>
                <span className="sr-only">({t("stepDone")})</span>
              </span>
            ) : (
              <>
                <Link href={step.href} className={linkStyle}>
                  {step.title}
                </Link>
                <span className="text-small text-ink-muted">{step.hint}</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </Section>
  );
}

function InProgress({ projects }: { projects: HomeProject[] }) {
  const t = useTranslations();
  return (
    <Section id="in-progress" title={t("Home.inProgress")}>
      {projects.length === 0 ? (
        <EmptyStateInline>
          {t("Home.noneInProgress")}{" "}
          <Link href="/projects/new" className={linkStyle}>
            {t("Home.startProject")}
          </Link>
        </EmptyStateInline>
      ) : (
        <ul className={listStyle}>
          {projects.map(({ id, name, progress }) => (
            <li
              key={id}
              className="flex flex-col gap-1.5 px-space-4 py-space-3"
            >
              <Link href={`/projects/${id}`} className={itemLinkStyle}>
                {name}
              </Link>
              {progress.rows > 0 && (
                <>
                  <span className="text-small text-ink-muted">
                    {t("Projects.progress.summary", progress)}
                  </span>
                  <ProgressBar done={progress.rowsDone} total={progress.rows} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function DueSoon({ projects }: { projects: DueProject[] }) {
  const t = useTranslations("Home");
  const dueDate = useDueDate();
  return (
    <Section id="due-soon" title={t("dueSoon")}>
      {projects.length === 0 ? (
        <EmptyStateInline>
          {t("noneDueSoon", { days: dueSoonDays })}
        </EmptyStateInline>
      ) : (
        <ul className={listStyle}>
          {projects.map((project) => {
            const date = dueDate(project.dueDate);
            const { overdue } = project;
            return (
              <li
                key={project.id}
                className="flex flex-col gap-0.5 px-space-4 py-space-3"
              >
                <Link
                  href={`/projects/${project.id}`}
                  className={itemLinkStyle}
                >
                  {project.name}
                </Link>
                <span className="text-small">
                  <span className={overdue ? "text-destructive" : undefined}>
                    {overdue ? t("overdue", { date }) : t("due", { date })}
                  </span>
                  {project.clientName && (
                    <span className="text-ink-muted">
                      {" · "}
                      {t("forClient", { client: project.clientName })}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

function LowStock({
  lowStock,
  hasInventory,
}: {
  lowStock: Home["lowStock"];
  hasInventory: boolean;
}) {
  const t = useTranslations();
  return (
    <Section id="low-stock" title={t("Home.lowStock")}>
      {lowStock.length > 0 ? (
        <ul className={listStyle}>
          {lowStock.map((variant) => (
            <li
              key={variant.id}
              className="flex flex-wrap items-center justify-between gap-x-space-3 gap-y-space-1 px-space-4 py-space-3"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <Link
                  href={`/inventory/variants/${variant.id}`}
                  className={itemLinkStyle}
                >
                  {variantLabel(variant)}
                </Link>
                <span className="text-small">
                  <StockLeft variant={variant} />
                </span>
              </div>
              <LowStockBadge />
            </li>
          ))}
        </ul>
      ) : hasInventory ? (
        <EmptyStateInline>{t("Home.noneLow")}</EmptyStateInline>
      ) : (
        <EmptyStateInline>
          {t("Home.noInventory")}{" "}
          <Link href="/inventory/items/new" className={linkStyle}>
            {t("Home.addInventory")}
          </Link>
        </EmptyStateInline>
      )}
    </Section>
  );
}
