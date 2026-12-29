"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useQuickLogRevision } from "@/components/quick-log/provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useI18n, useT } from "@/i18n/client";
import { smoothChartPath } from "@/lib/chart-path";
import { diffDays } from "@/lib/dates";
import type { WeightGoal, WeightOverview, WeightPoint } from "@/lib/weight";

export function WeightLog({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const task = useProfileTask();
  const confirm = useConfirm();
  const [data, setData] = useState<WeightOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  const logRevision = useQuickLogRevision();
  const [range, setRange] = useState<{ from: string; to: string }>();
  const [selected, setSelected] = useState<WeightPoint | undefined>();
  const [editGoal, setEditGoal] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [archive, setArchive] = useState<WeightGoal[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the retry counter starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    const query = range ? `?${new URLSearchParams(range)}` : "";
    void profileRequest<WeightOverview>(`/api/v1/weight${query}`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [range, revision, logRevision]);

  if (!data)
    return (
      <ProfileSection title={t("nav.weight")}>
        {failed ? (
          <button
            type="button"
            className="btn btn-outline self-start"
            onClick={() => retry((value) => value + 1)}
          >
            {t("suiteProfile.retry")}
          </button>
        ) : (
          <div role="status" aria-label={t("suiteProfile.loading")} className="skeleton h-12" />
        )}
      </ProfileSection>
    );
  const current = data;
  const refresh = () => retry((value) => value + 1);
  function saveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = String(form.get("day"));
    void task.run(async () => {
      await profileMutation(`/api/v1/weight/${date}`, "PUT", {
        weight_kg: Number(form.get("weight")),
        note: form.get("note") || null,
      });
      setSelected(undefined);
      refresh();
    }, t("suiteProfile.saved"));
  }
  async function remove(point: WeightPoint) {
    if (
      !(await confirm({
        description: t("weightLog.removePrompt", { date: point.measured_on }),
        danger: true,
      }))
    )
      return;
    await task.run(async () => {
      await profileMutation(`/api/v1/weight/${point.measured_on}`, "DELETE");
      if (selected?.measured_on === point.measured_on) setSelected(undefined);
      refresh();
    });
  }
  return (
    <div className="flex flex-col gap-4">
      <ProfileSection title={t("nav.weight")}>
        <WeightDetails data={current} />
        {compact ? (
          <Link href="/weight" className="btn btn-outline self-start">
            {t("weightLog.open")}
          </Link>
        ) : (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setRange({ from: String(form.get("from")), to: String(form.get("to")) });
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t("weightLog.from")}
              <input
                type="date"
                name="from"
                className="input"
                defaultValue={current.from}
                required
                max={current.today}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("weightLog.to")}
              <input
                type="date"
                name="to"
                className="input"
                defaultValue={current.to}
                required
                max={current.today}
              />
            </label>
            <button type="submit" className="btn btn-outline">
              {t("weightLog.show")}
            </button>
          </form>
        )}
      </ProfileSection>
      {!compact && (
        <>
          <ProfileSection title={t("weightLog.weighIn")}>
            <form
              key={selected?.measured_on ?? current.today}
              className="flex flex-col gap-3"
              onSubmit={saveWeight}
            >
              <fieldset disabled={task.pending} className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm">
                  {t("foodDiary.date")}
                  <input
                    name="day"
                    type="date"
                    className="input w-full"
                    required
                    defaultValue={selected?.measured_on ?? current.today}
                    max={current.today}
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {t("weightLog.kg")}
                  <input
                    name="weight"
                    type="number"
                    className="input w-full"
                    required
                    min={20}
                    max={500}
                    step={0.01}
                    defaultValue={
                      selected?.weight_kg ??
                      (current.latest?.measured_on === current.today
                        ? current.latest.weight_kg
                        : "")
                    }
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                  {t("weightLog.note")}
                  <input
                    name="note"
                    className="input w-full"
                    maxLength={1000}
                    defaultValue={
                      selected?.note ??
                      (current.latest?.measured_on === current.today
                        ? (current.latest.note ?? "")
                        : "")
                    }
                  />
                </label>
              </fieldset>
              <div className="flex gap-2">
                <button type="submit" className="btn btn-primary" disabled={task.pending}>
                  {t("suiteProfile.save")}
                </button>
                {selected && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setSelected(undefined)}
                  >
                    {t("common.cancel")}
                  </button>
                )}
              </div>
            </form>
            <ProfileFeedback {...task} />
            {failed && (
              <p role="alert" className="text-error text-sm">
                {t("weightLog.rangeError")}
              </p>
            )}
          </ProfileSection>
          <ProfileSection title={t("weightLog.goal")}>
            <div className="flex flex-wrap gap-2">
              {(!current.goal || current.goal.status === "active") && (
                <button type="button" className="btn btn-outline" onClick={() => setEditGoal(true)}>
                  {t(current.goal ? "common.edit" : "weightLog.setGoal")}
                </button>
              )}
              {current.goal && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() =>
                    void task.run(async () => {
                      await profileMutation(`/api/v1/goals/${current.goal?.id}`, "PATCH", {
                        status: "archived",
                      });
                      refresh();
                    })
                  }
                >
                  {t("weightLog.archive")}
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  if (showArchived) setShowArchived(false);
                  else
                    void task.run(async () => {
                      const goals = await profileRequest<WeightGoal[]>(
                        "/api/v1/goals?type=weight&includeArchived=true",
                      );
                      setArchive(goals.filter((goal) => goal.status === "archived"));
                      setShowArchived(true);
                    });
                }}
              >
                {t("weightLog.archived")}
              </button>
            </div>
            {showArchived &&
              (archive.length ? (
                <ul>
                  {archive.map((goal) => (
                    <li key={goal.id} className="flex items-center justify-between gap-2">
                      <span>
                        {goal.title} · {goal.target_value} {t("foodCatalog.kgUnit")}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          if (
                            !(await confirm({
                              description: t("foodCatalog.removePrompt", { name: goal.title }),
                              danger: true,
                            }))
                          )
                            return;
                          await task.run(async () => {
                            await profileMutation(`/api/v1/goals/${goal.id}`, "DELETE");
                            setArchive(archive.filter((item) => item.id !== goal.id));
                          });
                        }}
                      >
                        {t("common.delete")}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">{t("foodCatalog.noResults")}</p>
              ))}
          </ProfileSection>
          <ProfileSection title={t("weightLog.history")}>
            {current.series.length === 0 && <p className="text-sm">{t("weightLog.empty")}</p>}
            <ul className="max-h-96 divide-y divide-base-300 overflow-auto">
              {[...current.series].reverse().map((entry) => (
                <li
                  key={entry.measured_on}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div>
                    <time dateTime={entry.measured_on}>{entry.measured_on}</time> ·{" "}
                    {entry.weight_kg} {t("foodCatalog.kgUnit")}
                    {entry.note && <p className="text-sm">{entry.note}</p>}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setSelected(entry)}
                    >
                      {t("common.edit")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void remove(entry)}
                    >
                      {t("common.delete")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </ProfileSection>
          {editGoal && (
            <GoalEditor
              goal={current.goal}
              today={current.today}
              close={() => setEditGoal(false)}
              saved={() => {
                setEditGoal(false);
                refresh();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function WeightDetails({ data }: { data: WeightOverview }) {
  const { locale, t } = useI18n();
  const weight = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (
    <>
      {data.latest ? (
        <div className="flex flex-wrap gap-4 text-sm">
          <span>{t("weightLog.latest", { weight: weight.format(data.latest.weight_kg) })}</span>
          <span>{t("weightLog.trend", { weight: weight.format(data.latest.trend) })}</span>
        </div>
      ) : (
        <p className="text-sm">{t("weightLog.empty")}</p>
      )}
      {data.goal && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-medium">
            {data.goal.title} · {weight.format(data.goal.target_value)} {t("foodCatalog.kgUnit")}
          </p>
          {data.goal.status === "achieved" ? (
            <p>{t("weightLog.achieved")}</p>
          ) : (
            data.progress !== null && (
              <progress
                className="progress progress-primary w-full"
                aria-label={t("weightLog.goal")}
                value={data.progress}
                max={100}
              />
            )
          )}
          {data.goal.target_date && (
            <p>
              {t("weightLog.targetDate")}: {data.goal.target_date}
            </p>
          )}
          {data.forecast && <p>{t("weightLog.forecast", { date: data.forecast })}</p>}
        </div>
      )}
      {data.series.length > 0 && <WeightChart data={data} />}
    </>
  );
}

function WeightChart({ data }: { data: WeightOverview }) {
  const t = useT();
  const points = data.series;
  const first = points[0].measured_on;
  const last = points[points.length - 1];
  const forecast =
    data.forecast && data.goal && last.measured_on === data.latest?.measured_on
      ? { day: data.forecast, value: data.goal.target_value }
      : null;
  const span = Math.max(1, diffDays(first, forecast?.day ?? last.measured_on));
  const values = points.flatMap((point) => [point.weight_kg, point.trend]);
  if (forecast) values.push(forecast.value);
  const low = Math.min(...values) - 0.1;
  const high = Math.max(...values) + 0.1;
  const x = (point: WeightPoint) => 12 + (diffDays(first, point.measured_on) / span) * 376;
  const y = (value: number) => 128 - ((value - low) / (high - low)) * 116;
  const path = smoothChartPath(points.map((point) => ({ x: x(point), y: y(point.trend) })));
  return (
    <svg
      viewBox="0 0 400 140"
      role="img"
      aria-label={t("weightLog.chart")}
      className="w-full text-primary"
    >
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
      {forecast && (
        <line
          x1={x(last)}
          y1={y(last.trend)}
          x2={388}
          y2={y(forecast.value)}
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
      )}
      {points.map((point) => (
        <circle
          key={point.measured_on}
          cx={x(point)}
          cy={y(point.weight_kg)}
          r="3"
          className="fill-secondary"
        >
          <title>
            {point.measured_on}: {point.weight_kg}
          </title>
        </circle>
      ))}
    </svg>
  );
}

function GoalEditor({
  goal,
  today,
  close,
  saved,
}: {
  goal: WeightGoal | null;
  today: string;
  close: () => void;
  saved: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  return (
    <DialogShell
      title={t("weightLog.goal")}
      closeLabel={t("common.close")}
      onClose={() => {
        if (!task.pending) close();
      }}
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void task.run(async () => {
            await profileMutation(
              goal ? `/api/v1/goals/${goal.id}` : "/api/v1/goals",
              goal ? "PATCH" : "POST",
              {
                title: form.get("title"),
                target_value: Number(form.get("weight")),
                target_date: form.get("date") || null,
              },
            );
            saved();
          });
        }}
      >
        <fieldset disabled={task.pending} className="grid gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {t("weightLog.goalTitle")}
            <input
              name="title"
              className="input w-full"
              maxLength={255}
              required
              defaultValue={goal?.title ?? t("weightLog.goal")}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("weightLog.targetWeight")}
            <input
              name="weight"
              className="input w-full"
              type="number"
              min={20}
              max={500}
              step={0.01}
              required
              defaultValue={goal?.target_value}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("weightLog.targetDate")}
            <input
              name="date"
              className="input w-full"
              type="date"
              min={today}
              defaultValue={goal?.target_date ?? ""}
            />
          </label>
        </fieldset>
        <ProfileFeedback {...task} />
        <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
          {t("suiteProfile.save")}
        </button>
      </form>
    </DialogShell>
  );
}
