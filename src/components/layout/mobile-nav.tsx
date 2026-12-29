"use client";

/** FitApp bottom navigation for phones (the header links are desktop-only). */
import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";
import { useQuickLog } from "../quick-log/provider";
import { fitNavigation } from "./fit-navigation";
import { type MobileTab, MobileTabBar } from "./mobile-tab-bar";

export function MobileNav() {
  const t = useT();
  const pathname = usePathname();
  const { open } = useQuickLog();
  const tabs: MobileTab[] = fitNavigation.map(({ href, key, icon, areas }) => ({
    id: href,
    href,
    icon,
    label: t(key),
    active:
      pathname === href ||
      areas.some((area) => pathname === area || pathname.startsWith(`${area}/`)),
  }));
  tabs.splice(2, 0, {
    id: "add",
    icon: Plus,
    label: t("common.add"),
    primary: true,
    popup: "dialog",
    onClick: () => open({ kind: "menu" }),
  });
  return <MobileTabBar label={t("nav.mobileNavigation")} tabs={tabs} />;
}
