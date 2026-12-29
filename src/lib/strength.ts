import { addDays, parseDateOnly } from "./dates";

export type StrengthSet = { weight_kg: number | null; reps: number };
export type Progression = "none" | "linear" | "double";

export interface PlanExercise {
  exercise_id: number;
  target_sets: number;
  target_reps_min: number;
  target_reps_max: number;
  target_weight_kg: number | null;
  increment_kg: number;
  rest_seconds?: number | null;
  progression: Progression;
}

export function isoMonday(day: string) {
  return addDays(day, -((parseDateOnly(day).getUTCDay() + 6) % 7));
}

export function strengthMetrics(sets: readonly StrengthSet[]) {
  let maxWeight = 0;
  let e1rm = 0;
  let sessionVolume = 0;
  for (const { weight_kg, reps } of sets) {
    if (weight_kg === null) continue;
    maxWeight = Math.max(maxWeight, weight_kg);
    sessionVolume += Math.round(weight_kg * 100) * reps;
    if (reps <= 12) e1rm = Math.max(e1rm, Math.round(weight_kg * (1 + reps / 30) * 10) / 10);
  }
  return { max_weight: maxWeight, e1rm, session_volume: sessionVolume / 100 };
}

export function strengthSuggestion(plan: PlanExercise, last: readonly StrengthSet[]) {
  const previous = last.slice(0, plan.target_sets);
  const priorWeight = previous[0]?.weight_kg ?? plan.target_weight_kg;
  const fallback = {
    sets: plan.target_sets,
    reps: plan.target_reps_min,
    weight_kg: plan.target_weight_kg,
  };
  if (plan.progression === "none" || !previous.length || priorWeight === null) return fallback;
  const threshold = plan.progression === "linear" ? plan.target_reps_min : plan.target_reps_max;
  const ready =
    previous.length === plan.target_sets &&
    previous.every((set) => set.reps >= threshold && set.weight_kg === priorWeight);
  return {
    sets: plan.target_sets,
    reps:
      !ready && plan.progression === "double"
        ? Math.min(plan.target_reps_max, Math.min(...previous.map(({ reps }) => reps)) + 1)
        : plan.target_reps_min,
    weight_kg: ready ? Math.round((priorWeight + plan.increment_kg) * 100) / 100 : priorWeight,
  };
}
