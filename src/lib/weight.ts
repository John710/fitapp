import { addDays, diffDays } from "./dates";

export interface WeightEntry {
  measured_on: string;
  weight_kg: number;
  note: string | null;
}

export interface WeightPoint extends WeightEntry {
  trend: number;
}

export interface WeightGoal {
  id: number;
  title: string;
  target_value: number;
  start_value: number | null;
  start_date: string;
  target_date: string | null;
  status: "active" | "achieved" | "archived";
  achieved_at: string | null;
}

export interface WeightOverview {
  today: string;
  from: string;
  to: string;
  series: WeightPoint[];
  latest: WeightPoint | null;
  goal: WeightGoal | null;
  progress: number | null;
  forecast: string | null;
}

export function weightSeries(entries: readonly WeightEntry[]): WeightPoint[] {
  const sorted = [...entries].sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  let first = 0;
  let total = 0;
  return sorted.map((entry, index) => {
    total += Math.round(entry.weight_kg * 100);
    while (diffDays(sorted[first].measured_on, entry.measured_on) > 6) {
      total -= Math.round(sorted[first++].weight_kg * 100);
    }
    return { ...entry, trend: total / (100 * (index - first + 1)) };
  });
}

export function weightProgress(goal: WeightGoal | null, trend: number | null) {
  if (!goal || trend === null || goal.start_value === null) return null;
  if (goal.status === "achieved") return 100;
  const delta = goal.target_value - goal.start_value;
  if (delta === 0) return 100;
  return Math.round(Math.max(0, Math.min(1, (trend - goal.start_value) / delta)) * 1000) / 10;
}

export function reachedWeight(goal: WeightGoal, trend: number) {
  return (
    goal.start_value !== null &&
    (goal.start_value <= goal.target_value
      ? trend >= goal.target_value
      : trend <= goal.target_value)
  );
}

export function forecastWeight(
  points: readonly WeightPoint[],
  today: string,
  goal: WeightGoal | null,
) {
  if (goal?.status !== "active" || goal.start_value === null) return null;
  const recent = points.filter(
    ({ measured_on }) => measured_on >= addDays(today, -27) && measured_on <= today,
  );
  const first = recent[0];
  const last = recent.at(-1);
  if (
    !last ||
    !first ||
    recent.length < 4 ||
    diffDays(first.measured_on, last.measured_on) < 7 ||
    reachedWeight(goal, last.trend)
  )
    return null;
  const xs = recent.map(({ measured_on }) => diffDays(first.measured_on, measured_on));
  const xMean = xs.reduce((sum, day) => sum + day, 0) / xs.length;
  const yMean = recent.reduce((sum, point) => sum + point.trend, 0) / recent.length;
  let covariance = 0;
  let variance = 0;
  for (const [index, day] of xs.entries()) {
    covariance += (day - xMean) * (recent[index].trend - yMean);
    variance += (day - xMean) ** 2;
  }
  const slope = covariance / variance;
  const days = Math.ceil((goal.target_value - last.trend) / slope);
  return Number.isFinite(days) && days > 0 && days <= 365 ? addDays(today, days) : null;
}
