import { addDays, diffDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { activityInput, createActivity, listActivity } from "@/lib/server/activity";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const { today } = await getTargetContext(userId);
  const from = request.nextUrl.searchParams.get("from") ?? addDays(today, -29);
  const to = request.nextUrl.searchParams.get("to") ?? today;
  if (!isDiaryDate(from) || !isDiaryDate(to) || from > to || diffDays(from, to) > 365)
    return error("errors.invalid_date_range", 400);
  return foodJson(await listActivity(userId, from, to));
});

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const input = activityInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return error("errors.invalid_request", 400);
  return foodJson(await createActivity(userId, input.data), 201);
});
