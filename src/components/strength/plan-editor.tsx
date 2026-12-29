"use client";

import { type FormEvent, useState } from "react";
import { ProfileFeedback, profileMutation, useProfileTask } from "@/components/profile/profile-ui";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useT } from "@/i18n/client";
import type { PlanExercise } from "@/lib/strength";
import type { ExerciseView, PlanView } from "./types";

export function ExerciseOptions({
  exercises,
  selected,
}: {
  exercises: ExerciseView[];
  selected?: number;
}) {
  const t = useT();
  return (
    <>
      <option value="">{t("strength.chooseExercise")}</option>
      {exercises
        .filter((exercise) => !exercise.is_archived || exercise.id === selected)
        .map((exercise) => (
          <option key={exercise.id} value={exercise.id}>
            {exercise.name}
          </option>
        ))}
    </>
  );
}

type PlanLine = PlanExercise & { key: string };
type PlanDay = { key: string; name: string; weekday: number | null; exercises: PlanLine[] };

function blankLine(): PlanLine {
  return {
    key: crypto.randomUUID(),
    exercise_id: 0,
    target_sets: 3,
    target_reps_min: 8,
    target_reps_max: 12,
    target_weight_kg: null,
    increment_kg: 2.5,
    progression: "double",
  };
}

function blankDay(name: string): PlanDay {
  return { key: crypto.randomUUID(), name, weekday: null, exercises: [blankLine()] };
}

export function PlanEditor({
  plan,
  exercises,
  onClose,
  onSave,
}: {
  plan: PlanView | null;
  exercises: ExerciseView[];
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  const [days, setDays] = useState<PlanDay[]>(
    () =>
      plan?.days?.map((day) => ({
        key: String(day.id),
        name: day.name,
        weekday: day.weekday,
        exercises: day.exercises.map((exercise) => ({ ...exercise, key: crypto.randomUUID() })),
      })) ?? [blankDay(t("strength.dayName", { number: 1 }))],
  );

  function changeDay(key: string, value: Partial<PlanDay>) {
    setDays((previous) => previous.map((day) => (day.key === key ? { ...day, ...value } : day)));
  }

  function changeExercise(day: PlanDay, key: string, value: Partial<PlanLine>) {
    changeDay(day.key, {
      exercises: day.exercises.map((exercise) =>
        exercise.key === key ? { ...exercise, ...value } : exercise,
      ),
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void task.run(async () => {
      await profileMutation(
        plan ? `/api/v1/plans/${plan.id}` : "/api/v1/plans",
        plan ? "PUT" : "POST",
        {
          name: form.get("name"),
          description: form.get("description") || null,
          days: days.map((day) => ({
            name: day.name,
            weekday: day.weekday,
            exercises: day.exercises.map(({ key: _key, ...exercise }) => exercise),
          })),
        },
      );
      onSave();
    });
  }

  return (
    <DialogShell
      title={t(plan ? "strength.editPlan" : "strength.newPlan")}
      closeLabel={t("common.close")}
      size="lg"
      onClose={() => {
        if (!task.pending) onClose();
      }}
    >
      <form className="flex flex-col gap-3" onSubmit={save}>
        <fieldset className="flex flex-col gap-3" disabled={task.pending}>
          <label className="flex flex-col gap-1 text-sm">
            {t("wellbeing.name")}
            <input
              name="name"
              className="input w-full"
              required
              maxLength={160}
              defaultValue={plan?.name}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.description")}
            <textarea
              name="description"
              className="textarea w-full"
              maxLength={4000}
              defaultValue={plan?.description ?? ""}
            />
          </label>
          {days.map((day) => (
            <div
              className="flex flex-col gap-3 rounded-box border border-base-300 p-3"
              key={day.key}
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm">
                  {t("strength.session")}
                  <input
                    value={day.name}
                    onChange={(event) => changeDay(day.key, { name: event.target.value })}
                    maxLength={120}
                    required
                    className="input w-full"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {t("strength.weekday")}
                  <select
                    value={day.weekday ?? ""}
                    onChange={(event) =>
                      changeDay(day.key, { weekday: Number(event.target.value) || null })
                    }
                    className="select w-full"
                  >
                    <option value="">{t("strength.noWeekday")}</option>
                    {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                      <option key={weekday} value={weekday}>
                        {t(`strength.weekdays.${weekday}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {day.exercises.map((item) => (
                <div className="grid grid-cols-2 gap-2 rounded-box bg-base-200 p-2" key={item.key}>
                  <label className="col-span-2 flex flex-col gap-1 text-sm">
                    {t("strength.exercise")}
                    <select
                      className="select w-full"
                      required
                      value={item.exercise_id || ""}
                      onChange={(event) =>
                        changeExercise(day, item.key, { exercise_id: Number(event.target.value) })
                      }
                    >
                      <ExerciseOptions exercises={exercises} selected={item.exercise_id} />
                    </select>
                  </label>
                  {(
                    [
                      ["target_sets", "sets", 1, 20, 1],
                      ["target_reps_min", "minReps", 1, 100, 1],
                      ["target_reps_max", "maxReps", 1, 100, 1],
                      ["target_weight_kg", "load", 0, 9999.99, 0.01],
                      ["increment_kg", "increment", 0.01, 999.99, 0.01],
                      ["rest_seconds", "rest", 0, 3600, 1],
                    ] as const
                  ).map(([field, key, min, max, step]) => (
                    <label className="flex flex-col gap-1 text-sm" key={field}>
                      {t(`strength.${key}`)}
                      <input
                        type="number"
                        className="input w-full"
                        min={min}
                        max={max}
                        step={step}
                        value={item[field] ?? ""}
                        required={field !== "target_weight_kg" && field !== "rest_seconds"}
                        onChange={(event) =>
                          changeExercise(day, item.key, {
                            [field]: event.target.value ? Number(event.target.value) : null,
                          })
                        }
                      />
                    </label>
                  ))}
                  <label className="flex flex-col gap-1 text-sm">
                    {t("strength.progression")}
                    <select
                      className="select w-full"
                      value={item.progression}
                      onChange={(event) =>
                        changeExercise(day, item.key, {
                          progression: event.target.value as PlanExercise["progression"],
                        })
                      }
                    >
                      {(["none", "linear", "double"] as const).map((value) => (
                        <option value={value} key={value}>
                          {t(`strength.progressions.${value}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm self-end"
                    disabled={day.exercises.length <= 1}
                    onClick={() =>
                      changeDay(day.key, {
                        exercises: day.exercises.filter(({ key }) => item.key !== key),
                      })
                    }
                  >
                    {t("common.delete")}
                  </button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={day.exercises.length >= 20}
                  onClick={() => changeDay(day.key, { exercises: [...day.exercises, blankLine()] })}
                >
                  {t("strength.addExercise")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={days.length <= 1}
                  onClick={() => setDays(days.filter(({ key }) => day.key !== key))}
                >
                  {t("strength.removeDay")}
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-outline btn-sm self-start"
            disabled={days.length >= 7}
            onClick={() =>
              setDays([...days, blankDay(t("strength.dayName", { number: days.length + 1 }))])
            }
          >
            {t("strength.addDay")}
          </button>
        </fieldset>
        <ProfileFeedback {...task} />
        <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
          {t("suiteProfile.save")}
        </button>
      </form>
    </DialogShell>
  );
}
