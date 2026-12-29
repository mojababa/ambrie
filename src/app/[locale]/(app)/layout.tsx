import Link from "next/link";
import { Suspense } from "react";

import {
  AppSidebarNav,
  AppTabBarNav,
  SettingsLink,
} from "@/components/app/app-nav";
import { LogOutButton } from "@/components/app/log-out-button";
import { NotificationBell } from "@/components/app/notification-bell";
import { RunningTimer } from "@/components/app/running-timer";
import { SessionGate } from "@/components/app/session-gate";
import { AccountLocaleSync } from "@/components/i18n/account-locale-sync";
import { Loader } from "@/components/ui/loader";
import { Logo } from "@/components/ui/logo";
import { Toaster } from "@/components/ui/toast";

// The logged-in app. The chrome is static; everything under it waits for the
// session check, which redirects to /login when no one is logged in. Layouts
// don't re-render on client-side navigation, so pages check the session too.
//
// Mobile first: a top bar and a bottom tab bar on phones; from `md` up, the
// design system's sidebar beside a main column of at most `content-max`, unless
// a page sets a smaller maximum. On paper, only the page itself.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row print:block">
      <aside className="hidden w-sidebar shrink-0 flex-col gap-space-6 overflow-y-auto bg-surface-sidebar px-space-3 py-space-6 md:sticky md:top-0 md:flex md:h-dvh print:hidden">
        <div className="flex items-center justify-between gap-space-2">
          <Link
            href="/home"
            className="flex min-h-control items-center rounded-md px-space-3"
          >
            <Logo />
          </Link>
          <NotificationBell />
        </div>
        <RunningTimer />
        <div className="flex-1">
          <AppSidebarNav />
        </div>
        <LogOutButton showLabel />
      </aside>

      <header className="flex items-center justify-between gap-space-2 border-b bg-surface-sidebar px-space-4 py-space-2 md:hidden print:hidden">
        <Link href="/home" className="flex min-h-control items-center">
          <Logo />
        </Link>
        <div className="flex min-w-0 items-center gap-space-1">
          <RunningTimer compact />
          <NotificationBell />
          <SettingsLink />
          <LogOutButton />
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col px-space-4 pt-space-6 pb-24 md:px-[clamp(var(--space-5),4vw,var(--space-14))] md:pt-space-10 md:pb-space-10 print:block print:p-0">
        {/* globals.css limits what's in it to `content-max`. */}
        <div
          data-slot="app-content"
          className="flex w-full flex-1 flex-col print:block"
        >
          <Suspense fallback={<Loader />}>
            <SessionGate>{children}</SessionGate>
          </Suspense>
          <Suspense>
            <AccountLocaleSync />
          </Suspense>
        </div>
      </div>

      <Toaster />

      <div className="md:hidden print:hidden">
        <AppTabBarNav />
      </div>
    </div>
  );
}
