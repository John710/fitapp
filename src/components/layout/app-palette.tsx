"use client";
import {
  Activity,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  CookingPot,
  Droplet,
  Dumbbell,
  HeartPulse,
  House,
  LayoutGrid,
  type LucideIcon,
  Moon,
  Ruler,
  Scale,
  Settings,
  Target,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
/** FitApp navigation commands for the suite palette. */
import { useCallback, useMemo } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { matchesQuery } from "@/lib/search";
import {
  CommandPalette,
  CommandPaletteButton,
  type PaletteItem,
  type PaletteSection,
  paletteLabels,
} from "./command-palette";

const SECTIONS: { href: string; key: string; icon: LucideIcon; admin?: boolean }[] = [
  { href: "/", key: "nav.today", icon: House },
  { href: "/diary", key: "nav.diary", icon: CalendarDays },
  { href: "/health-overview", key: "experience.health", icon: HeartPulse },
  { href: "/weight", key: "nav.weight", icon: Scale },
  { href: "/products", key: "nav.products", icon: ClipboardList },
  { href: "/recipes", key: "nav.recipes", icon: CookingPot },
  { href: "/habits", key: "wellbeing.habits", icon: Droplet },
  { href: "/wellbeing", key: "wellbeing.title", icon: Moon },
  { href: "/body", key: "wellbeing.body", icon: Ruler },
  { href: "/workouts", key: "strength.title", icon: Dumbbell },
  { href: "/workouts/plans", key: "strength.plans", icon: Dumbbell },
  { href: "/workouts/exercises", key: "strength.exercises", icon: Dumbbell },
  { href: "/workouts/muscles", key: "strength.muscleMap.title", icon: Dumbbell },
  { href: "/cardio", key: "activity.title", icon: Activity },
  { href: "/reports", key: "reports.title", icon: ChartNoAxesCombined },
  { href: "/goals", key: "fitnessGoals.title", icon: Target },
  { href: "/family", key: "family.title", icon: UsersRound },
  { href: "/settings/targets", key: "nav.targets", icon: Target },
  { href: "/profile", key: "profile.title", icon: UserRound },
  { href: "/settings", key: "nav.settings", icon: Settings },
  { href: "/admin", key: "nav.admin", icon: UsersRound, admin: true },
];

export function AppPaletteButton() {
  return <CommandPaletteButton labels={paletteLabels(useTranslations("suitePalette"))} />;
}
export function AppPalette() {
  const t = useTranslations();
  const router = useRouter();
  const { user } = useAuth();
  const commands = useMemo<PaletteItem[]>(
    () =>
      SECTIONS.filter((section) => !section.admin || user?.role === "admin").map((section) => ({
        key: `cmd-${section.href}`,
        label: t(section.key),
        group: "commands",
        action: "navigate",
        href: section.href,
      })),
    [t, user?.role],
  );
  const load = useCallback(
    async (query: string, _signal: AbortSignal): Promise<PaletteSection[]> => {
      const filtered = commands.filter((item) => !query || matchesQuery(item.label, query));
      return filtered.length
        ? [{ key: "commands", label: t("search.groupCommands"), items: filtered }]
        : [];
    },
    [commands, t],
  );
  const renderIcon = (item: PaletteItem) => {
    const Icon = SECTIONS.find((section) => section.href === item.href)?.icon ?? LayoutGrid;
    return <Icon className="size-4" aria-hidden />;
  };
  return (
    <CommandPalette
      labels={paletteLabels(useTranslations("suitePalette"))}
      storageKey="fitapp:palette-recents"
      load={load}
      activate={(item) => {
        if (item.href) router.push(item.href);
      }}
      renderIcon={renderIcon}
    />
  );
}
