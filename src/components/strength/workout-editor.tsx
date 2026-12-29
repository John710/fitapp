"use client";

import { type FormEvent, useState } from "react";
import { ProfileFeedback, profileMutation, useProfileTask } from "@/components/profile/profile-ui";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useT } from "@/i18n/client";
import type { StrengthSet } from "@/lib/strength";
import { RestTimer } from "./rest-timer";
import type { ExerciseView, ScheduledDetail, WorkoutDetail } from "./types";
import { WorkoutExercisePicker } from "./workout-exercise-picker";

type SetLine = StrengthSet & { key: string };
type ExerciseLine = {
  key: string;
  exercise_id: number;
  note: string;
  sets: SetLine[];
  restSeconds?: number | null;
};

function newSet(reps = 8, weight_kg: number | null = null): SetLine {
  return { key: crypto.randomUUID(), reps, weight_kg };
}

export function WorkoutEditor({
  exercises,
  workout,
  scheduled,
  repeat,
  today,
  onClose,
  onSave,
}: {
  exercises: ExerciseView[];
  workout?: WorkoutDetail;
  scheduled?: ScheduledDetail;
  repeat?: WorkoutDetail;
  today: string;
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  const [rest, setRest] = useState<{ lineKey: string; deadline: number }>();
  const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const [lines, setLines] = useState<ExerciseLine[]>(() => {
    const source = workout ?? repeat;
    if (source)
      return source.exercises.map((item) => {
        const exercise = exercisesById.get(item.exercise_id);
        const replace = Boolean(repeat && (!exercise || exercise.is_archived));
        return {
          key: crypto.randomUUID(),
          exercise_id: replace ? 0 : item.exercise_id,
          note: item.note ?? "",
          sets: item.sets.map((set) => newSet(set.reps, replace ? null : set.weight_kg)),
        };
      });
    if (scheduled?.exercises.length)
      return scheduled.exercises.map(({ exercise_id, rest_seconds, suggestion }) => ({
        key: crypto.randomUUID(),
        exercise_id,
        restSeconds: rest_seconds,
        note: "",
        sets: Array.from({ length: suggestion.sets }, () =>
          newSet(suggestion.reps, suggestion.weight_kg),
        ),
      }));
    return [{ key: crypto.randomUUID(), exercise_id: 0, note: "", sets: [newSet()] }];
  });
  const restingLine = lines.find(({ key }) => key === rest?.lineKey);
  const restingExercise = restingLine && exercisesById.get(restingLine.exercise_id);

  function change(key: string, value: Partial<ExerciseLine>) {
    setLines((previous) =>
      previous.map((line) => (line.key === key ? { ...line, ...value } : line)),
    );
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void task.run(async () => {
      await profileMutation(
        workout ? `/api/v1/workouts/${workout.id}` : "/api/v1/workouts",
        workout ? "PUT" : "POST",
        {
          name: form.get("name"),
          performed_on: form.get("date"),
          duration_min: Number(form.get("duration")) || null,
          note: form.get("note") || null,
          scheduled_workout_id: scheduled?.id ?? workout?.scheduled_workout_id ?? null,
          exercises: lines.map(({ exercise_id, note, sets }) => ({
            exercise_id,
            note: note || null,
            sets: sets.map(({ reps, weight_kg }) => ({ reps, weight_kg })),
          })),
        },
      );
      onSave();
    });
  }

  return (
    <DialogShell
      title={t(workout ? "strength.editWorkout" : "strength.logWorkout")}
      closeLabel={t("common.close")}
      size="lg"
      onClose={() => {
        if (!task.pending) onClose();
      }}
    >
      <form className="flex flex-col gap-3" onSubmit={save}>
        <fieldset className="flex flex-col gap-3" disabled={task.pending}>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              {t("wellbeing.name")}
              <input
                name="name"
                className="input w-full"
                required
                maxLength={160}
                defaultValue={workout?.name ?? scheduled?.name ?? repeat?.name}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("foodDiary.date")}
              <input
                name="date"
                type="date"
                className="input w-full"
                required
                defaultValue={workout?.performed_on ?? scheduled?.scheduled_on ?? today}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("strength.duration")}
              <input
                name="duration"
                type="number"
                min={1}
                max={720}
                className="input w-full"
                defaultValue={workout?.duration_min ?? ""}
              />
            </label>
          </div>
          {lines.map((line) => (
            <div
              className="flex flex-col gap-2 rounded-box border border-base-300 p-3"
              key={line.key}
            >
              <WorkoutExercisePicker
                exercises={exercises}
                selected={exercisesById.get(line.exercise_id)}
                canReplace={!workout}
                onChange={(exercise_id) => {
                  if (rest?.lineKey === line.key) setRest(undefined);
                  change(line.key, {
                    exercise_id,
                    sets:
                      !workout && line.exercise_id
                        ? line.sets.map((set) => ({ ...set, weight_kg: null }))
                        : line.sets,
                  });
                }}
              />
              {line.sets.map((set) => (
                <div
                  className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]"
                  key={set.key}
                >
                  <label className="flex flex-col gap-1 text-sm">
                    {t("strength.reps")}
                    <input
                      type="number"
                      min={1}
                      max={100}
                      required
                      className="input w-full"
                      value={set.reps || ""}
                      onChange={(event) =>
                        change(line.key, {
                          sets: line.sets.map((item) =>
                            item.key === set.key
                              ? { ...item, reps: Number(event.target.value) }
                              : item,
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm">
                    {t("strength.load")}
                    <input
                      type="number"
                      min={0}
                      max={9999.99}
                      step="0.01"
                      className="input w-full"
                      value={set.weight_kg ?? ""}
                      onChange={(event) =>
                        change(line.key, {
                          sets: line.sets.map((item) =>
                            item.key === set.key
                              ? {
                                  ...item,
                                  weight_kg: event.target.value ? Number(event.target.value) : null,
                                }
                              : item,
                          ),
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={line.sets.length === 1}
                    onClick={() =>
                      change(line.key, { sets: line.sets.filter((item) => item.key !== set.key) })
                    }
                  >
                    {t("strength.removeSet")}
                  </button>
                </div>
              ))}
              <label className="flex flex-col gap-1 text-sm">
                {t("strength.exerciseNote")}
                <input
                  className="input w-full"
                  value={line.note}
                  maxLength={4000}
                  onChange={(event) => change(line.key, { note: event.target.value })}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={line.sets.length >= 20}
                  onClick={() => {
                    const last = line.sets.at(-1);
                    change(line.key, { sets: [...line.sets, newSet(last?.reps, last?.weight_kg)] });
                  }}
                >
                  {t("strength.addSet")}
                </button>
                {!workout && line.exercise_id > 0 && line.restSeconds !== 0 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setRest({
                        lineKey: line.key,
                        deadline: Date.now() + (line.restSeconds ?? 90) * 1000,
                      })
                    }
                  >
                    {t("strength.startRest", { seconds: line.restSeconds ?? 90 })}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={lines.length === 1}
                  onClick={() => setLines(lines.filter(({ key }) => key !== line.key))}
                >
                  {t("strength.removeExercise")}
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-outline btn-sm self-start"
            disabled={lines.length >= 30}
            onClick={() =>
              setLines([
                ...lines,
                { key: crypto.randomUUID(), exercise_id: 0, note: "", sets: [newSet()] },
              ])
            }
          >
            {t("strength.addExercise")}
          </button>
          <label className="flex flex-col gap-1 text-sm">
            {t("strength.workoutNote")}
            <textarea
              name="note"
              maxLength={4000}
              className="textarea w-full"
              defaultValue={workout?.note ?? ""}
            />
          </label>
        </fieldset>
        <ProfileFeedback {...task} />
        <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
          {t("suiteProfile.save")}
        </button>
        {rest && restingExercise && (
          <RestTimer
            key={rest.deadline}
            deadline={rest.deadline}
            exercise={restingExercise.name}
            onClose={() => setRest(undefined)}
          />
        )}
      </form>
    </DialogShell>
  );
}
