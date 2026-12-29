import { foodJson } from "@/lib/server/food-catalog/http";
import { listMeasurements, saveMeasurements } from "@/lib/server/wellbeing/body";
import { type DayRoute, requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { measurementsInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute<DayRoute>(async ({ userId, error }, _request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  return day
    ? foodJson(await listMeasurements(userId, day.date, day.date))
    : error("errors.invalid_request", 400);
});

export const PUT = wellbeingRoute<DayRoute>(async ({ userId, error }, request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  const data = measurementsInput.safeParse(await request.json().catch(() => null));
  if (!day || !data.success) return error("errors.invalid_request", 400);
  await saveMeasurements(userId, day.date, data.data.sites);
  return foodJson(await listMeasurements(userId, day.date, day.date));
});

export const DELETE = wellbeingRoute<DayRoute>(async ({ userId, error }, _request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  if (!day) return error("errors.invalid_request", 400);
  await saveMeasurements(userId, day.date, {});
  return foodJson([]);
});
