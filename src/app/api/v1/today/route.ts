import type { NextRequest } from "next/server";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getFoodDiaryDay } from "@/lib/server/food-diary/store";
import { readDailyHealthMetric } from "@/lib/server/health-metrics";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getCalendar } from "@/lib/server/strength/calendar";
import { getWeightOverview } from "@/lib/server/weight/store";
import { listHabits, listSupplements } from "@/lib/server/wellbeing/activity";
import { getCheckin, getSleep } from "@/lib/server/wellbeing/checkins";
import { getWaterDay } from "@/lib/server/wellbeing/hydration";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const date = diaryDate
    .optional()
    .safeParse(request.nextUrl.searchParams.get("date") ?? undefined);
  if (!date.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today, profile } = await getTargetContext(userId);
  const nutrition = await getFoodDiaryDay(userId, date.data, today);
  const [weight, water, habits, supplements, sleep, checkin, workouts, metrics] = await Promise.all(
    [
      getWeightOverview(userId, nutrition.today, nutrition.date, nutrition.date),
      getWaterDay(userId, nutrition.date, nutrition.today),
      listHabits(userId, nutrition.date, nutrition.today),
      listSupplements(userId, nutrition.date),
      getSleep(userId, nutrition.date),
      getCheckin(userId, nutrition.date),
      getCalendar(userId, nutrition.date, nutrition.date, nutrition.today),
      readDailyHealthMetric(userId, nutrition.date),
    ],
  );
  return foodJson({
    nutrition,
    weight,
    water,
    habits,
    supplements,
    sleep,
    checkin,
    workouts,
    metrics,
    profile_completed: Boolean(profile.onboarding_completed_at),
    timezone: profile.timezone,
  });
}
