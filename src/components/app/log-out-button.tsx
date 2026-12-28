"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { beforeLeaving } from "@/components/forms/leave-guard";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export function LogOutButton({ showLabel = false }: { showLabel?: boolean }) {
  const t = useTranslations("AppNav");
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logOut() {
    setPending(true);
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <Button
      variant="text"
      size={showLabel ? "default" : "icon"}
      onClick={() => beforeLeaving(logOut)}
      disabled={pending}
      aria-label={showLabel ? undefined : t("logOut")}
      // Quiet, like the navigation around it.
      className={cn("text-ink-muted", showLabel && "justify-start px-3")}
    >
      <LogOut aria-hidden />
      {showLabel && t("logOut")}
    </Button>
  );
}
