import { addDays, diffDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getCalendar } from "@/lib/server/strength/calendar";
import { strengthRoute } from "@/lib/server/strength/http";
export const GET = strengthRoute(async ({ userId, error }, request) => {
  const { today } = await getTargetContext(userId);
  const from = request.nextUrl.searchParams.get("from") ?? addDays(today, -14);
  const to = request.nextUrl.searchParams.get("to") ?? addDays(today, 41);
  if (!isDiaryDate(from) || !isDiaryDate(to) || from > to || diffDays(from, to) > 365)
    return error("errors.invalid_date_range", 400);
  return foodJson(await getCalendar(userId, from, to, today));
});
