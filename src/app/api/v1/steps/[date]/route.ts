import { z } from "zod";
import { saveManualSteps } from "@/lib/server/activity";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { type DayRoute, wellbeingRoute } from "@/lib/server/wellbeing/http";

const input = z.strictObject({ steps: z.int().min(0).max(250000) });

export const PUT = wellbeingRoute<DayRoute>(async ({ userId, error }, request, { params }) => {
  const day = diaryDate.safeParse((await params).date);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!day.success || !parsed.success) return error("errors.invalid_request", 400);
  await saveManualSteps(userId, day.data, parsed.data.steps);
  return foodJson({ date: day.data, steps: parsed.data.steps });
});
