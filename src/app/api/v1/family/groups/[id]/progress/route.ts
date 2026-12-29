import { addDays, diffDays } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { familyProgress } from "@/lib/server/family";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const { today } = await getTargetContext(userId);
  const from = request.nextUrl.searchParams.get("from") ?? addDays(today, -6);
  const to = request.nextUrl.searchParams.get("to") ?? today;
  if (!isDiaryDate(from) || !isDiaryDate(to) || from > to || diffDays(from, to) > 365)
    return error("errors.invalid_date_range", 400);
  const progress = await familyProgress(userId, id, from, to);
  return progress ? foodJson(progress) : error("family.missing", 404);
});
