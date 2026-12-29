import { z } from "zod";
import { foodJson } from "@/lib/server/food-catalog/http";
import { addSleepDuration, getSleep, saveSleep } from "@/lib/server/wellbeing/checkins";
import { type DayRoute, requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { sleepInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute<DayRoute>(async ({ userId, error }, _request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  return day ? foodJson(await getSleep(userId, day.date)) : error("errors.invalid_request", 400);
});

const durationInput = z.strictObject({ duration_min: z.int().min(1).max(1440) });

export const POST = wellbeingRoute<DayRoute>(async ({ userId, error }, request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  const body = durationInput.safeParse(await request.json().catch(() => null));
  if (!day || !body.success) return error("errors.invalid_request", 400);
  if (!(await addSleepDuration(userId, day.date, body.data.duration_min)))
    return error("experience.sleepExists", 409);
  return foodJson(await getSleep(userId, day.date), 201);
});

export const PUT = wellbeingRoute<DayRoute>(async ({ userId, error }, request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  const body = sleepInput.safeParse(await request.json().catch(() => null));
  if (!day || !body.success) return error("errors.invalid_request", 400);
  if (!(await saveSleep(userId, day.date, day.timezone, body.data)))
    return error("wellbeing.invalidSleep", 422);
  return foodJson(await getSleep(userId, day.date));
});

export const DELETE = wellbeingRoute<DayRoute>(async ({ userId, error }, _request, { params }) => {
  const day = await requestDay(userId, (await params).date);
  if (!day) return error("errors.invalid_request", 400);
  await saveSleep(userId, day.date, day.timezone, null);
  return foodJson(null);
});
