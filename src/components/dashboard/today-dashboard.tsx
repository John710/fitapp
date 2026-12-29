"use client";

import { Droplet, Moon, Scale, Utensils } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useAuth } from "@/components/providers/auth-provider";
import { useQuickLog } from "@/components/quick-log/provider";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { RecordSource } from "@/components/wellbeing/record-source";
import { useI18n, useT } from "@/i18n/client";
import type { FoodDiaryDay } from "@/lib/food-diary";
import type { readDailyHealthMetric } from "@/lib/server/health-metrics";
import type { getCalendar } from "@/lib/server/strength/calendar";
import type { getWeightOverview } from "@/lib/server/weight/store";
import type { getSleep } from "@/lib/server/wellbeing/checkins";
import type { getWaterDay } from "@/lib/server/wellbeing/hydration";
import { DashboardTrends } from "./trends";

type Today = {
  nutrition: FoodDiaryDay;
  weight: Awaited<ReturnType<typeof getWeightOverview>>;
  water: Awaited<ReturnType<typeof getWaterDay>>;
  sleep: Awaited<ReturnType<typeof getSleep>>;
  workouts: Awaited<ReturnType<typeof getCalendar>>;
  metrics: Awaited<ReturnType<typeof readDailyHealthMetric>>;
  profile_completed: boolean;
  timezone: string;
};

const starterAreas = [
  { href: "/diary", label: "experience.food" },
  { href: "/workouts", label: "experience.training" },
  { href: "/health-overview", label: "experience.health" },
] as const;

function Starter() {
  const { user } = useAuth();
  const t = useT();
  const key = `fitapp:starter:${user?.id ?? ""}`;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    try {
      setVisible(!localStorage.getItem(key));
    } catch {
      setVisible(true);
    }
  }, [key]);
  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(key, "done");
    } catch {
      // The choice can still be skipped with storage disabled.
    }
  }
  if (!visible) return null;
  return (
    <ProfileSection title={t("experience.starterTitle")}>
      <div className="flex flex-wrap gap-2">
        {starterAreas.map(({ href, label }) => (
          <Link className="btn btn-outline btn-sm" key={href} href={href} onClick={dismiss}>
            {t(label)}
          </Link>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={dismiss}>
          {t("experience.starterSkip")}
        </button>
      </div>
    </ProfileSection>
  );
}

export function TodayDashboard() {
  const { locale, t } = useI18n();
  const { open, revision } = useQuickLog();
  const resource = useDayResource<Today>("/api/v1/today", revision);
  const task = useProfileTask();
  const waterRequest = useRef<string | null>(null);
  const [charts, setCharts] = useState(false);
  const current = resource.data;
  const date = current?.nutrition.date;

  function logWater() {
    if (!date) return;
    void task.run(async () => {
      waterRequest.current ??= crypto.randomUUID();
      await profileMutation("/api/v1/water", "POST", {
        logged_on: date,
        amount_ml: 250,
        request_id: waterRequest.current,
      });
      waterRequest.current = null;
      resource.reload();
    }, t("suiteProfile.saved"));
  }

  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const cards = current
    ? [
        {
          href: "/diary",
          label: t("experience.food"),
          value:
            current.nutrition.mode === "normal"
              ? t("experience.kcal", { value: number.format(current.nutrition.totals.kcal) })
              : "—",
          hint: current.nutrition.target
            ? t("experience.remaining", {
                value: number.format(
                  Math.max(0, current.nutrition.target.kcal - current.nutrition.totals.kcal),
                ),
              })
            : undefined,
        },
        {
          href: "/habits",
          label: t("wellbeing.water"),
          value: t("experience.milliliters", { value: number.format(current.water.total_ml) }),
          hint: current.water.target_ml
            ? t("experience.waterGoal", { value: number.format(current.water.target_ml) })
            : undefined,
        },
        {
          href: "/weight",
          label: t("nav.weight"),
          value: current.weight.latest
            ? t("experience.kilograms", { value: number.format(current.weight.latest.weight_kg) })
            : "—",
          hint:
            current.weight.latest?.measured_on !== date
              ? current.weight.latest?.measured_on
              : undefined,
        },
        {
          href: "/wellbeing",
          label: t("wellbeing.sleep"),
          value: current.sleep
            ? t("wellbeing.sleepTotal", { minutes: current.sleep.duration_min })
            : "—",
        },
        {
          href: "/health-overview#health-metrics",
          label: t("experience.steps"),
          value: current.metrics?.steps != null ? number.format(current.metrics.steps) : "—",
        },
      ]
    : [];
  const planned = current?.workouts.scheduled.filter(({ status }) => status === "planned") ?? [];

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="font-semibold font-serif text-2xl">{t("nav.today")}</h1>
        {date && (
          <time dateTime={date} className="text-sm text-base-content/65">
            {new Intl.DateTimeFormat(locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            }).format(new Date(date))}
          </time>
        )}
      </header>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <button
          className="btn btn-primary justify-start"
          type="button"
          onClick={() => open({ kind: "food", date })}
        >
          <Utensils className="size-4" aria-hidden /> {t("experience.logFood")}
        </button>
        <button
          className="btn btn-outline justify-start"
          type="button"
          disabled={!date || task.pending}
          onClick={logWater}
        >
          <Droplet className="size-4" aria-hidden /> {t("experience.waterQuick")}
        </button>
        <button
          className="btn btn-outline justify-start"
          type="button"
          onClick={() => open({ kind: "weight", date })}
        >
          <Scale className="size-4" aria-hidden /> {t("weightLog.weighIn")}
        </button>
        <button
          className="btn btn-outline justify-start"
          type="button"
          onClick={() => open({ kind: "sleep", date })}
        >
          <Moon className="size-4" aria-hidden /> {t("experience.logSleep")}
        </button>
      </div>
      <ProfileFeedback {...task} />
      {(!current || resource.failed) && <WaitForData {...resource} />}
      {current && (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {cards.map(({ href, label, value, hint }) => (
            <Link
              key={href}
              href={href}
              className="flex min-w-0 flex-col gap-1 rounded-box border border-base-300 bg-base-100 px-3 py-2 hover:bg-base-200"
            >
              <span className="text-xs text-base-content/65">{label}</span>
              <span className="font-semibold tabular-nums">{value}</span>
              {hint && <span className="text-xs text-base-content/65">{hint}</span>}
              {href === "/wellbeing" && current.sleep && (
                <RecordSource
                  source={current.sleep.source}
                  updatedAt={current.sleep.updated_at}
                  timezone={current.timezone}
                />
              )}
              {href.startsWith("/health-overview") && current.metrics?.steps_source && (
                <RecordSource source={current.metrics.steps_source} />
              )}
            </Link>
          ))}
        </div>
      )}
      <ProfileSection title={t("experience.workoutsToday")}>
        {planned.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {planned.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2">
                <span>{row.name}</span>
                <button
                  className="btn btn-primary btn-sm"
                  type="button"
                  onClick={() => open({ kind: "workout", date, scheduledId: row.id })}
                >
                  {t("strength.startWorkout")}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          current && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-base-content/65">
                {current.workouts.sessions.map(({ name }) => name).join(", ") ||
                  t("experience.noWorkoutToday")}
              </p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => open({ kind: "workout", date })}
              >
                {t("strength.logWorkout")}
              </button>
            </div>
          )
        )}
      </ProfileSection>
      {current &&
        !current.profile_completed &&
        !current.nutrition.entries.length &&
        !current.weight.latest &&
        !current.workouts.sessions.length && <Starter />}
      <details
        className="rounded-box border border-base-300 bg-base-100"
        onToggle={(event) => {
          if (event.currentTarget.open) setCharts(true);
        }}
      >
        <summary className="cursor-pointer px-4 py-3 font-semibold">
          {t("experience.charts")}
        </summary>
        {charts && (
          <div className="p-3">
            <DashboardTrends />
          </div>
        )}
      </details>
    </div>
  );
}
