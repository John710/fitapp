import {
  Activity,
  ChartNoAxesCombined,
  ChevronRight,
  Droplet,
  HeartPulse,
  Moon,
  Ruler,
  Scale,
  Target,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DashboardTrends } from "@/components/dashboard/trends";
import { HealthSyncStatus } from "@/components/wellbeing/health-sync-status";

const sections = [
  { href: "/weight", label: "nav.weight", icon: Scale },
  { href: "/body", label: "wellbeing.body", icon: Ruler },
  { href: "/wellbeing", label: "wellbeing.title", icon: Moon },
  { href: "/habits", label: "experience.waterHabits", icon: Droplet },
  { href: "/goals", label: "fitnessGoals.title", icon: Target },
  { href: "/reports", label: "reports.title", icon: ChartNoAxesCombined },
  { href: "/settings/profile", label: "settings.profile_link", icon: HeartPulse },
  { href: "/family", label: "family.title", icon: UsersRound },
  { href: "/settings/integrations", label: "healthImport.settings", icon: Activity },
] as const;

export default async function HealthOverviewPage() {
  const t = await getTranslations();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("experience.health")}</h1>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-12 items-center gap-3 rounded-box border border-base-300 bg-base-100 px-3 py-2 hover:bg-base-200"
            >
              <Icon className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="flex-1">{t(label)}</span>
              <ChevronRight className="size-4 shrink-0 text-base-content/40" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <HealthSyncStatus />
      <section id="health-metrics" className="scroll-mt-24">
        <DashboardTrends />
      </section>
    </div>
  );
}
