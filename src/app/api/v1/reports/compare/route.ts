import { addDays, diffDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { compareReports } from "@/lib/server/reports";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const period = request.nextUrl.searchParams.get("period") ?? "week";
  if (period !== "week" && period !== "month") return error("errors.invalid_request", 400);
  const { today } = await getTargetContext(userId);
  const to = request.nextUrl.searchParams.get("to") ?? today;
  if (!isDiaryDate(to)) return error("errors.invalid_date_range", 400);
  const from =
    request.nextUrl.searchParams.get("from") ?? addDays(to, period === "week" ? -6 : -29);
  if (
    !isDiaryDate(from) ||
    from > to ||
    diffDays(from, to) > 365 ||
    !isDiaryDate(addDays(from, -diffDays(from, to) - 1))
  ) {
    return error("errors.invalid_date_range", 400);
  }
  return foodJson(await compareReports(userId, from, to));
});
