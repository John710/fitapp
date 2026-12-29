"use client";

import { Trophy } from "lucide-react";
import { ProfileSection, profileDate } from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useI18n } from "@/i18n/client";

type Item = {
  key: string;
  kind: "streak" | "record" | "goal";
  unlocked_at: string;
  detail: Record<string, string | number>;
};

export function Achievements() {
  const { t, locale } = useI18n();
  const resource = useDayResource<{ items: Item[] }>("/api/v1/achievements");
  return (
    <ProfileSection title={t("achievements.title")}>
      {!resource.data || resource.failed ? (
        <WaitForData {...resource} />
      ) : resource.data.items.length === 0 ? (
        <p className="text-sm text-base-content/65">{t("achievements.empty")}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {resource.data.items.map((row) => (
            <li className="flex items-start gap-2 rounded-box bg-base-200 p-3" key={row.key}>
              <Trophy className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-medium">
                  {row.kind === "streak"
                    ? t(`achievements.streak.${row.detail.metric}`, {
                        count: row.detail.count ?? 0,
                        name: row.detail.name ?? "",
                      })
                    : row.kind === "goal"
                      ? t("achievements.goal", { name: row.detail.name ?? "" })
                      : `${row.detail.name ?? ""} · ${t(`strength.metrics.${row.detail.metric}`)} · ${t("strength.volumeValue", { weight: row.detail.value ?? 0 })}`}
                </p>
                <p className="text-sm text-base-content/65">
                  {profileDate(row.unlocked_at, locale)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );
}
