"use client";

import { useLocale } from "next-intl";
import { useState } from "react";
import { DashboardLineChart, plotHeight, plotWidth } from "@/components/dashboard/line-chart";
import { ProfileSection } from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { projectChartSeries } from "@/lib/chart-path";
import { type DashboardDay, dashboardGroups } from "@/lib/dashboard-metrics";

function TrendCard({
  label,
  days,
  metric,
}: {
  label: string;
  days: DashboardDay[];
  metric: string;
}) {
  const locale = useLocale();
  const t = useT();
  const values = days.map((day) => day.values[metric] ?? null);
  const latest = values.findLastIndex((value) => value !== null);
  const [picked, setPicked] = useState<number | null>(null);
  const active = picked ?? latest;
  const value = values[active];
  const formatDate = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const formatValue = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const dates = days.map(({ date }) => formatDate.format(new Date(date)));
  const { points } = projectChartSeries(values, plotWidth, plotHeight);
  return (
    <article
      aria-label={label}
      className="flex min-w-0 flex-col gap-2 rounded-box border border-base-300 p-3"
    >
      <h4 className="font-medium text-sm">{label}</h4>
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-lg tabular-nums">
          {value == null ? "—" : formatValue.format(value)}
        </span>
        <span className="text-base-content/65 text-xs">{dates[active]}</span>
      </p>
      <DashboardLineChart
        series={[
          {
            key: metric,
            points,
            stroke: "stroke-primary",
            fill: "fill-primary/10",
            dot: "bg-primary",
          },
        ]}
        labels={dates.map((date, index) =>
          t("dashboardTrends.point", {
            date,
            value: values[index] === null ? "—" : formatValue.format(values[index]),
          }),
        )}
        activeIndex={active}
        onSelect={setPicked}
        className="mx-1 my-1 h-20"
        keyboardNavigation
      />
      <div className="flex justify-between gap-2 text-base-content/65 text-xs">
        <span>{dates[0]}</span>
        <span>{dates.at(-1)}</span>
      </div>
    </article>
  );
}

export function DashboardTrends() {
  const t = useT();
  const [period, setPeriod] = useState<7 | 30>(7);
  const resource = useDayResource<{ days: DashboardDay[] }>(`/api/v1/today/trends?days=${period}`);
  const days = resource.data?.days;
  return (
    <ProfileSection title={t("dashboardTrends.title")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset className="join">
          <legend className="sr-only">{t("reports.range")}</legend>
          {([7, 30] as const).map((range) => (
            <button
              type="button"
              className={`btn btn-sm join-item ${period === range ? "btn-primary" : "btn-outline"}`}
              aria-pressed={period === range}
              key={range}
              onClick={() => setPeriod(range)}
            >
              {t("dashboardTrends.days", { count: range })}
            </button>
          ))}
        </fieldset>
        <button type="button" className="btn btn-ghost btn-sm" onClick={resource.reload}>
          {t("dashboardTrends.refresh")}
        </button>
      </div>
      {resource.failed || !days || days.length !== period ? (
        <WaitForData {...resource} />
      ) : (
        Object.entries(dashboardGroups).map(([group, metrics]) => {
          const entries = Object.entries(metrics);
          const present = entries.filter(([metric]) =>
            days.some(({ values }) => values[metric] != null),
          );
          const noData = entries.filter(([metric]) => !present.some(([key]) => key === metric));
          return (
            <section key={group} className="flex flex-col gap-2">
              <h3 className="font-semibold text-sm">{t(`dashboardTrends.groups.${group}`)}</h3>
              {!!present.length && (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {present.map(([metric, label]) => (
                    <TrendCard
                      key={`${period}-${metric}`}
                      metric={metric}
                      label={t(label)}
                      days={days}
                    />
                  ))}
                </div>
              )}
              {!!noData.length && (
                <details className="text-base-content/65 text-sm">
                  <summary className="cursor-pointer">
                    {t("dashboardTrends.noSamples", { count: noData.length })}
                  </summary>
                  <ul className="mt-1 list-disc pl-5">
                    {noData.map(([metric, label]) => (
                      <li key={metric}>{t(label)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          );
        })
      )}
    </ProfileSection>
  );
}
