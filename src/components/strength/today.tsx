"use client";

import Link from "next/link";
import { ProfileSection } from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import type { ScheduledView } from "./types";

export function TodayWorkouts() {
  const t = useT();
  const resource = useDayResource<{
    workouts: {
      scheduled: ScheduledView[];
      sessions: Array<{ id: number; name: string; scheduled_workout_id: number | null }>;
    };
  }>("/api/v1/today");
  const workouts = resource.data?.workouts;
  const completed = new Set(
    workouts?.sessions.map(({ scheduled_workout_id }) => scheduled_workout_id),
  );
  const pending = workouts?.scheduled.filter(({ id }) => !completed.has(id)) ?? [];
  return (
    <ProfileSection title={t("strength.title")}>
      {resource.failed || !workouts ? (
        <WaitForData {...resource} />
      ) : pending.length || workouts.sessions.length ? (
        <ul className="space-y-1 text-sm">
          {pending.map((row) => (
            <li key={row.id}>
              {row.name} · {t(`strength.status.${row.status}`)}
            </li>
          ))}
          {workouts.sessions.map((row) => (
            <li key={`logged-${row.id}`}>
              {row.name} · {t("strength.status.completed")}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-base-content/65">{t("strength.emptyToday")}</p>
      )}
      <Link href="/workouts" className="btn btn-outline btn-sm self-start">
        {t("strength.history")}
      </Link>
    </ProfileSection>
  );
}
