"use client";
import { HeartPulse, Plus } from "lucide-react";
import { HeaderAccount } from "@/components/layout/account-controls";
import { AppPalette, AppPaletteButton } from "@/components/layout/app-palette";
import { HeaderNotifications } from "@/components/layout/header-notifications";
import { SiteHeader } from "@/components/layout/site-header";
import { useT } from "@/i18n/client";
import { shellLabels } from "@/lib/shell-types";
import { useQuickLog } from "../quick-log/provider";
import { fitNavigation } from "./fit-navigation";
export function AppHeader() {
  const t = useT();
  const { open } = useQuickLog();
  return (
    <SiteHeader
      name="FitApp"
      homeHref="/"
      icon={<HeartPulse className="size-5 shrink-0" aria-hidden />}
      links={fitNavigation.map((item) => ({ href: item.href, label: t(item.key) }))}
      labels={shellLabels((key) => t(`shell.${key}`))}
      search={
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn btn-primary btn-sm hidden md:inline-flex"
            onClick={() => open({ kind: "menu" })}
          >
            <Plus className="size-4" aria-hidden /> {t("common.add")}
          </button>
          <AppPaletteButton />
        </div>
      }
      bell={<HeaderNotifications />}
      account={<HeaderAccount />}
    >
      <AppPalette />
    </SiteHeader>
  );
}
