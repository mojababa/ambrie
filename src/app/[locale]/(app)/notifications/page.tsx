import type { Metadata } from "next";
import { useFormatter, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  StockLeft,
  useDueDate,
  variantLabel,
} from "@/components/app/alert-parts";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/pill";
import { Loader } from "@/components/ui/loader";
import {
  listNotifications,
  type DueSoonNotification,
  type LowStockNotification,
  type Notification,
} from "@/server/notifications/notifications";
import { requireWorkspaceContext } from "@/server/session";

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  openNotificationAction,
} from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Notifications");
  return { title: t("title") };
}

export default function NotificationsPage() {
  const t = useTranslations("Notifications");
  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense fallback={<Loader />}>
        <Notifications />
      </Suspense>
    </main>
  );
}

async function Notifications() {
  const [t, ctx] = await Promise.all([
    getTranslations("Notifications"),
    requireWorkspaceContext(),
  ]);
  const notifications = await listNotifications(ctx);
  if (!notifications.length) {
    return <p className="text-muted-foreground">{t("empty")}</p>;
  }

  return (
    <>
      {notifications.some((notification) => !notification.read) && (
        <form action={markAllNotificationsReadAction}>
          <Button type="submit" variant="outline">
            {t("markAllRead")}
          </Button>
        </form>
      )}
      <ul className="flex flex-col divide-y rounded-lg border">
        {notifications.map((notification) => (
          <NotificationEntry
            key={notification.id}
            notification={notification}
          />
        ))}
      </ul>
    </>
  );
}

/**
 * A notification: opening it marks it read and goes to what it is about,
 * the variant running low or the project coming due.
 */
function NotificationEntry({ notification }: { notification: Notification }) {
  const t = useTranslations("Notifications");
  const format = useFormatter();

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="flex flex-col gap-1">
        <form action={openNotificationAction}>
          <input type="hidden" name="id" value={notification.id} />
          <button
            type="submit"
            className={`min-h-control text-left underline-offset-4 hover:underline ${notification.read ? "" : "font-semibold"}`}
          >
            {notification.kind === "due-soon" ? (
              <DueSoonTitle notification={notification} />
            ) : (
              <LowStockTitle notification={notification} />
            )}
          </button>
        </form>
        {notification.kind === "due-soon" ? (
          <DueSoonDetails notification={notification} />
        ) : (
          <LowStockDetails notification={notification} />
        )}
        <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {!notification.read && <Pill tone="calm">{t("new")}</Pill>}
          {format.dateTime(notification.createdAt, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
      </div>
      {!notification.read && (
        <form action={markNotificationReadAction}>
          <input type="hidden" name="id" value={notification.id} />
          <Button type="submit" variant="text">
            {t("markRead")}
          </Button>
        </form>
      )}
    </li>
  );
}

/** What may be needed more of, and for which projects when any reserve it. */
function LowStockTitle({
  notification: { variant, projects },
}: {
  notification: LowStockNotification;
}) {
  const t = useTranslations("Notifications");
  const format = useFormatter();
  const name = variantLabel(variant);
  return projects.length
    ? t("lowStockFor", {
        name,
        count: projects.length,
        projects: format.list(projects.map((project) => project.name)),
      })
    : t("lowStock", { name });
}

/** How much of the variant is left, and at what it alerts. */
function LowStockDetails({
  notification: { variant },
}: {
  notification: LowStockNotification;
}) {
  return (
    <span className="text-sm">
      <StockLeft variant={variant} />
    </span>
  );
}

function DueSoonTitle({
  notification: { project },
}: {
  notification: DueSoonNotification;
}) {
  const t = useTranslations("Notifications");
  const dueDate = useDueDate();
  return t("dueSoon", { name: project.name, date: dueDate(project.dueDate) });
}

/** Who the project is for, when it's for someone. */
function DueSoonDetails({
  notification: { project },
}: {
  notification: DueSoonNotification;
}) {
  const t = useTranslations("Notifications");
  if (!project.clientName) return null;
  return (
    <span className="text-sm">
      {t("forClient", { client: project.clientName })}
    </span>
  );
}
