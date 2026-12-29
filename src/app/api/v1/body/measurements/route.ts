import { z } from "zod";
import { addDays, diffDays } from "@/lib/dates";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { listMeasurements } from "@/lib/server/wellbeing/body";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { measurementSites } from "@/lib/wellbeing";

const query = z.object({
  from: diaryDate.optional(),
  to: diaryDate.optional(),
  site: z.enum(measurementSites).optional(),
});

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const body = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!body.success) return error("errors.invalid_request", 400);
  const day = await requestDay(userId, body.data.to ?? null);
  if (!day) return error("errors.invalid_request", 400);
  const from = body.data.from ?? addDays(day.date, -89);
  if (from > day.date || diffDays(from, day.date) > 365)
    return error("errors.invalid_date_range", 400);
  return foodJson({
    from,
    to: day.date,
    rows: await listMeasurements(userId, from, day.date, body.data.site),
  });
});
