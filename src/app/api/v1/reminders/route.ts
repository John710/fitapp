import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { listReminders, reminderInput, saveReminder } from "@/lib/server/reminders";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await listReminders(userId)));

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const input = reminderInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return error("errors.invalid_request", 400);
  const { today } = await getTargetContext(userId);
  const row = await saveReminder(userId, input.data, today);
  return row ? foodJson(row, 201) : error("errors.invalid_request", 400);
});
