import { Suspense } from "react";

import { LogOutButton } from "@/components/app/log-out-button";
import { AccountLocaleSync } from "@/components/i18n/account-locale-sync";
import { Logo } from "@/components/ui/logo";

// Steps a logged-in user goes through before the app: no app navigation yet,
// but a way out.
export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="flex items-center justify-between border-b px-4 py-2">
        <Logo />
        <LogOutButton />
      </header>
      {children}
      <Suspense>
        <AccountLocaleSync />
      </Suspense>
    </>
  );
}
