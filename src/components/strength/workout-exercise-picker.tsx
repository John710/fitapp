"use client";

import { useId, useState } from "react";
import { useT } from "@/i18n/client";
import { ExerciseOptions } from "./plan-editor";
import type { ExerciseView } from "./types";

export function WorkoutExercisePicker({
  exercises,
  selected,
  canReplace,
  onChange,
}: {
  exercises: ExerciseView[];
  selected?: ExerciseView;
  canReplace: boolean;
  onChange: (id: number) => void;
}) {
  const t = useT();
  const id = useId();
  const [replacing, setReplacing] = useState(false);

  if (!selected || !canReplace)
    return (
      <label className="flex flex-col gap-1 text-sm">
        {t("strength.exercise")}
        <select
          required
          className="select w-full"
          value={selected?.id ?? ""}
          onChange={(event) => onChange(Number(event.target.value))}
        >
          <ExerciseOptions exercises={exercises} selected={selected?.id} />
        </select>
      </label>
    );

  const alternatives = exercises.filter(
    (exercise) => !exercise.is_archived && exercise.id !== selected.id,
  );
  const similar = alternatives.filter(
    (exercise) =>
      exercise.muscle_group === selected.muscle_group &&
      (!selected.movement_patterns.length ||
        !exercise.movement_patterns.length ||
        exercise.movement_patterns.some((pattern) => selected.movement_patterns.includes(pattern))),
  );
  const similarIds = new Set(similar.map((exercise) => exercise.id));
  const other = alternatives.filter((exercise) => !similarIds.has(exercise.id));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{selected.name}</p>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          aria-expanded={replacing}
          aria-controls={id}
          disabled={!alternatives.length}
          onClick={() => setReplacing(!replacing)}
        >
          {t("strength.replaceExercise")}
        </button>
      </div>
      <label id={id} hidden={!replacing} className={replacing ? "flex flex-col gap-1 text-sm" : ""}>
        {t("strength.chooseReplacement")}
        <select
          className="select w-full"
          value=""
          onChange={(event) => {
            const replacement = Number(event.target.value);
            if (!replacement) return;
            onChange(replacement);
            setReplacing(false);
          }}
        >
          <option value="">{t("strength.chooseExercise")}</option>
          {similar.length > 0 && (
            <optgroup label={t("strength.similarExercises")}>
              {similar.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </optgroup>
          )}
          {other.length > 0 && (
            <optgroup label={t("strength.otherExercises")}>
              {other.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {replacing && <p className="text-xs text-base-content/65">{t("strength.replacementLoad")}</p>}
    </div>
  );
}
