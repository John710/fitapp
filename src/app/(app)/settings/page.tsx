"use client";

import { Bell, ChevronRight, Plug, Sparkles, UsersRound } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { InstallApp } from "@/components/settings/install-app";
import { SettingsFrame } from "@/components/settings/settings-frame";
import { useT } from "@/i18n/client";

export default function SettingsPage() {
  const t = useT();
  const { user } = useAuth();
  const links = [
    { href: "/settings/notifications", label: t("reminders.title"), icon: Bell },
    { href: "/settings/integrations", label: t("healthImport.settings"), icon: Plug },
    { href: "/settings/ai", label: t("ai.title"), icon: Sparkles },
    ...(user?.role === "admin"
      ? [{ href: "/admin", label: t("settings.admin_link"), icon: UsersRound }]
      : []),
  ];
  return (
    <SettingsFrame
      sections={[{ id: "settings-sections", label: t("experience.settingsServices") }]}
    >
      <section id="settings-sections" tabIndex={-1} className="flex scroll-my-24 flex-col gap-3">
        <h2 className="font-semibold font-serif text-lg">{t("experience.settingsServices")}</h2>
        <ul className="divide-base-300 flex flex-col divide-y overflow-hidden rounded-box border border-base-300 bg-base-100">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="hover:bg-base-200/60 flex items-center gap-3 px-4 py-3 text-sm transition-colors"
                >
                  <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                  <span className="flex-1">{item.label}</span>
                  <ChevronRight className="size-4 text-base-content/40" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <InstallApp />
    </SettingsFrame>
  );
}
