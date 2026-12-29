import type { NextRequest } from "next/server";
import { listActivity } from "@/lib/server/activity";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getFoodDiaryDay } from "@/lib/server/food-diary/store";
import { getCalendar } from "@/lib/server/strength/calendar";
import { getLatestWorkout } from "@/lib/server/strength/workouts";
import { getWeightOverview } from "@/lib/server/weight/store";
import { getWaterDay } from "@/lib/server/wellbeing/hydration";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId, viaApiToken } = resolved.user;
  const lang = await getUserLang(userId);
  if (!viaApiToken) return jsonError("errors.invalid_token", lang, 403);
  const input = diaryDate
    .optional()
    .safeParse(request.nextUrl.searchParams.get("date") ?? undefined);
  if (!input.success) return jsonError("errors.invalid_request", lang, 400);
  const diary = await getFoodDiaryDay(userId, input.data);
  const { date, today, totals, target, streak } = diary;
  const [water, weight, training, last, activity] = await Promise.all([
    getWaterDay(userId, date, today),
    getWeightOverview(userId, date, date, date),
    getCalendar(userId, date, date, today),
    getLatestWorkout(userId, date),
    listActivity(userId, date, date),
  ]);
  const planned = training.scheduled.find((workout) => workout.status === "planned");
  return foodJson({
    date,
    nutrition: { ...totals, kcal_target: target?.kcal ?? null, evaluated: diary.mode === "normal" },
    water: { ml: water.total_ml, target_ml: water.target_ml },
    weight: {
      latest_kg: weight.latest?.weight_kg ?? null,
      trend_kg: weight.latest?.trend ?? null,
      measured_on: weight.latest?.measured_on ?? null,
      goal_target_kg: weight.goal?.target_value ?? null,
    },
    workout: {
      planned: planned ? { name: planned.name, status: planned.status } : null,
      completed_today: training.sessions.length + activity.length,
      last,
    },
    streaks: { food: streak.current, water: water.streak.current },
  });
}
