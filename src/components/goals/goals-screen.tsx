"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { ExerciseOptions } from "@/components/strength/plan-editor";
import type { ExerciseView } from "@/components/strength/types";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";

const metrics = [
  "workouts_per_week",
  "steps_per_day",
  "active_minutes_per_week",
  "exercise_weight_kg",
] as const;
type Metric = (typeof metrics)[number];
type GoalView = {
  id: number;
  type?: "activity" | "strength";
  title: string;
  metric?: Metric;
  target_value: number;
  current_value?: number;
  percent?: number;
  status: string;
};
type Today = {
  nutrition: { target: { kcal: number; protein_g: number; carbs_g: number; fat_g: number } | null };
  water: { target_ml: number | null };
};

export function GoalsScreen() {
  const t = useT();
  const task = useProfileTask();
  const confirm = useConfirm();
  const [dialog, setDialog] = useState(false);
  const [archived, setArchived] = useState(false);
  const [metric, setMetric] = useState<Metric>("workouts_per_week");
  const goals = useDayResource<GoalView[]>(`/api/v1/goals?includeArchived=${archived}`);
  const today = useDayResource<Today>("/api/v1/today");
  const exercises = useDayResource<ExerciseView[]>("/api/v1/exercises");
  const strength = metric === "exercise_weight_kg";
  const maximum = {
    workouts_per_week: 100,
    steps_per_day: 250000,
    active_minutes_per_week: 10080,
    exercise_weight_kg: 9999.99,
  };
  const nutrition = today.data?.nutrition.target;

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void task.run(async () => {
      await profileMutation("/api/v1/goals", "POST", {
        title: form.get("title"),
        metric,
        type: strength ? "strength" : "activity",
        target_value: Number(form.get("target")),
        target_date: form.get("date") || null,
        ...(strength ? { exercise_id: Number(form.get("exercise")) } : {}),
      });
      setDialog(false);
      goals.reload();
    });
  }

  return (
    <>
      {!dialog && <ProfileFeedback {...task} />}
      <ProfileSection title={t("fitnessGoals.daily")}>
        {!today.data ? (
          <WaitForData {...today} />
        ) : (
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-box bg-base-200 p-3">
              <dt className="text-sm text-base-content/70">{t("settings.targets_link")}</dt>
              <dd>
                {nutrition
                  ? t("fitnessGoals.nutrition", {
                      kcal: nutrition.kcal,
                      protein: nutrition.protein_g,
                      carbs: nutrition.carbs_g,
                      fat: nutrition.fat_g,
                    })
                  : "—"}
              </dd>
            </div>
            <div className="rounded-box bg-base-200 p-3">
              <dt className="text-sm text-base-content/70">{t("reports.metrics.water")}</dt>
              <dd>{today.data.water.target_ml ?? "—"}</dd>
            </div>
          </dl>
        )}
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-outline btn-sm" href="/settings/targets">
            {t("settings.targets_link")}
          </Link>
          <Link className="btn btn-outline btn-sm" href="/habits">
            {t("wellbeing.habits")}
          </Link>
        </div>
      </ProfileSection>
      <ProfileSection title={t("fitnessGoals.goals")}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={task.pending}
            onClick={() => {
              task.setError(null);
              setDialog(true);
            }}
          >
            {t("fitnessGoals.add")}
          </button>
          <Link href="/weight" className="btn btn-outline btn-sm">
            {t("nav.weight")}
          </Link>
          <label className="label text-sm">
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              checked={archived}
              onChange={(event) => setArchived(event.target.checked)}
            />
            {t("strength.showArchived")}
          </label>
        </div>
        {goals.failed || !goals.data ? (
          <WaitForData {...goals} />
        ) : goals.data.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("fitnessGoals.empty")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {goals.data.map((goal) => (
              <li key={goal.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-medium">{goal.title}</span>
                  <p className="text-sm text-base-content/65">
                    {t(`fitnessGoals.metrics.${goal.metric ?? "weight"}`)} ·{" "}
                    {goal.current_value === undefined
                      ? t("reports.value", { value: goal.target_value })
                      : t("fitnessGoals.progress", {
                          current: goal.current_value,
                          target: goal.target_value,
                        })}{" "}
                    · {t(`fitnessGoals.status.${goal.status}`)}
                  </p>
                  {goal.percent !== undefined && (
                    <progress
                      className="progress progress-primary w-32"
                      max="100"
                      value={goal.percent}
                      aria-label={goal.title}
                    />
                  )}
                </div>
                {goal.type && (
                  <div className="flex gap-1">
                    {goal.status !== "archived" && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={task.pending}
                        onClick={() =>
                          void task.run(async () => {
                            await profileMutation(`/api/v1/goals/${goal.id}`, "PATCH", {
                              status: "archived",
                            });
                            goals.reload();
                          })
                        }
                      >
                        {t("strength.archive")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-error"
                      disabled={task.pending}
                      onClick={async () => {
                        if (
                          await confirm({
                            description: t("fitnessGoals.delete", { name: goal.title }),
                            danger: true,
                          })
                        ) {
                          void task.run(async () => {
                            await profileMutation(`/api/v1/goals/${goal.id}`, "DELETE");
                            goals.reload();
                          });
                        }
                      }}
                    >
                      {t("common.delete")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
      {dialog && (
        <DialogShell
          title={t("fitnessGoals.add")}
          closeLabel={t("common.close")}
          onClose={() => {
            if (!task.pending) setDialog(false);
          }}
        >
          <form className="flex flex-col gap-3" onSubmit={create}>
            <fieldset className="flex flex-col gap-3" disabled={task.pending}>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.name")}
                <input name="title" className="input w-full" required maxLength={160} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("strength.metric")}
                <select
                  className="select w-full"
                  value={metric}
                  onChange={(event) => setMetric(event.target.value as Metric)}
                >
                  {metrics.map((item) => (
                    <option key={item} value={item}>
                      {t(`fitnessGoals.metrics.${item}`)}
                    </option>
                  ))}
                </select>
              </label>
              {strength && (
                <label className="flex flex-col gap-1 text-sm">
                  {t("strength.exercise")}
                  <select name="exercise" className="select w-full" required defaultValue="">
                    <ExerciseOptions exercises={exercises.data ?? []} />
                  </select>
                </label>
              )}
              <label className="flex flex-col gap-1 text-sm">
                {t("fitnessGoals.target")}
                <input
                  name="target"
                  className="input w-full"
                  type="number"
                  min={strength ? 0.01 : 1}
                  max={maximum[metric]}
                  step={strength ? 0.01 : 1}
                  required
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("fitnessGoals.deadline")}
                <input name="date" type="date" className="input w-full" />
              </label>
            </fieldset>
            <ProfileFeedback {...task} />
            <button
              type="submit"
              className="btn btn-primary self-end"
              disabled={task.pending || (strength && !exercises.data)}
            >
              {t("suiteProfile.save")}
            </button>
          </form>
        </DialogShell>
      )}
    </>
  );
}
