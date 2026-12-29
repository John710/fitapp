"use client";

import { useState } from "react";
import { ProfileSection } from "@/components/profile/profile-ui";
import { DayField, useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { smoothChartPath } from "@/lib/chart-path";
import { addDays } from "@/lib/dates";
import { csvDatasets } from "@/lib/reports";
import type { getReport } from "@/lib/server/reports";
import { isoMonday } from "@/lib/strength";

type Report = Awaited<ReturnType<typeof getReport>>;
const series = {
  kcal: (day: Report["days"][number]) => day.nutrition?.kcal ?? null,
  weight: (day: Report["days"][number]) => day.weight_trend,
  water: (day: Report["days"][number]) => day.water_ml,
  sleep: (day: Report["days"][number]) => day.sleep_minutes,
  workouts: (day: Report["days"][number]) => day.workouts,
  volume: (day: Report["days"][number]) => day.strength_volume,
};

export function ReportScreen() {
  const t = useT();
  const [picked, setPicked] = useState("");
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [metric, setMetric] = useState<keyof typeof series>("kcal");
  const [dataset, setDataset] = useState<(typeof csvDatasets)[number]>("food_entries");
  const initial = useDayResource<{ date: string }>("/api/v1/integrations/health/daily");
  const selected = picked || initial.data?.date;
  const from = selected && (period === "week" ? isoMonday(selected) : addDays(selected, -29));
  const to = from && (period === "week" ? addDays(from, 6) : selected);
  const comparison = useDayResource<{
    current: Report;
    previous: Report;
    change: Record<string, { absolute: number | null; percent: number | null }>;
  }>(
    from && to
      ? `/api/v1/reports/compare?from=${from}&to=${to}&period=${period}`
      : "/api/v1/reports/compare",
  );
  const current = comparison.data?.current;
  const summary = current?.summary;
  const points = (current?.days ?? []).flatMap((day, index) => {
    const value = series[metric](day);
    return value === null ? [] : [{ day: day.date, index, value }];
  });
  const min = Math.min(...points.map(({ value }) => value));
  const max = Math.max(...points.map(({ value }) => value));
  const display = (value: number | null) => (value === null ? "—" : t("reports.value", { value }));

  return (
    <>
      <ProfileSection title={t("reports.period")}>
        <div className="flex flex-wrap items-end gap-3">
          {selected ? (
            <DayField date={selected} onChange={setPicked} />
          ) : (
            <WaitForData {...initial} />
          )}
          <label className="flex flex-col gap-1 text-sm">
            {t("reports.range")}
            <select
              className="select"
              value={period}
              onChange={(event) => setPeriod(event.target.value === "month" ? "month" : "week")}
            >
              <option value="week">{t("reports.week")}</option>
              <option value="month">{t("reports.month")}</option>
            </select>
          </label>
        </div>
        {comparison.failed || !summary || current?.from !== from || current.to !== to ? (
          <WaitForData {...comparison} />
        ) : (
          <>
            <span className="text-sm text-base-content/65">
              {from} — {to}
            </span>
            <dl className="grid gap-3 sm:grid-cols-2">
              {Object.entries({
                loggedDays: summary.logged_days,
                kcal: summary.nutrition_average.kcal,
                protein: summary.nutrition_average.protein_g,
                carbs: summary.nutrition_average.carbs_g,
                fat: summary.nutrition_average.fat_g,
                weight: summary.weight_latest,
                workouts: summary.workouts,
                activityMinutes: summary.activity_minutes,
                sleep: summary.sleep_minutes_average,
                waterDays: summary.water_target_days,
                habits: summary.habits_completed,
              }).map(([key, value]) => (
                <div key={key} className="rounded-box bg-base-200 p-3">
                  <dt className="text-sm text-base-content/70">{t(`reports.metrics.${key}`)}</dt>
                  <dd className="text-lg font-semibold">{display(value)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </ProfileSection>
      {current && current.from === from && current.to === to && comparison.data && (
        <ProfileSection title={t("reports.trends")}>
          <label className="flex flex-col gap-1 self-start text-sm">
            {t("strength.metric")}
            <select
              className="select"
              value={metric}
              onChange={(event) => setMetric(event.target.value as keyof typeof series)}
            >
              {Object.keys(series).map((key) => (
                <option key={key} value={key}>
                  {t(`reports.metrics.${key}`)}
                </option>
              ))}
            </select>
          </label>
          {points.length ? (
            <svg
              viewBox="0 0 320 120"
              className="max-h-52 w-full text-primary"
              role="img"
              aria-label={t(`reports.metrics.${metric}`)}
            >
              <path d="M12 108H308" stroke="currentColor" fill="none" opacity=".3" />
              <path
                d={smoothChartPath(
                  points.map(({ index, value }) => ({
                    x: 12 + (index * 296) / Math.max(1, current.days.length - 1),
                    y: 108 - ((value - min) * 96) / (max - min || 1),
                  })),
                )}
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              />
            </svg>
          ) : (
            <p className="text-sm text-base-content/65">{t("reports.empty")}</p>
          )}
          <h3 className="font-semibold">{t("reports.compare")}</h3>
          <dl className="grid gap-2 sm:grid-cols-2">
            {Object.entries(comparison.data.change).map(([key, { absolute, percent }]) => (
              <div key={key} className="flex justify-between gap-2 text-sm">
                <dt>{t(`reports.metrics.${key}`)}</dt>
                <dd>
                  {display(absolute)}
                  {percent === null ? "" : ` (${t("reports.percent", { value: percent })})`}
                </dd>
              </div>
            ))}
          </dl>
        </ProfileSection>
      )}
      <ProfileSection title={t("reports.export")}>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-sm">
            {t("reports.dataset")}
            <select
              className="select"
              value={dataset}
              onChange={(event) => setDataset(event.target.value as typeof dataset)}
            >
              {csvDatasets.map((name) => (
                <option key={name} value={name}>
                  {t(`reports.datasets.${name}`)}
                </option>
              ))}
            </select>
          </label>
          <a className="btn btn-outline" href={`/api/v1/export?format=csv&dataset=${dataset}`}>
            CSV
          </a>
          <a className="btn btn-outline" href="/api/v1/export?format=json">
            JSON
          </a>
        </div>
      </ProfileSection>
    </>
  );
}
