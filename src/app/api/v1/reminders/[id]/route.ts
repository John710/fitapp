import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import {
  reminderInput,
  reminderToggle,
  removeReminder,
  saveReminder,
  toggleReminder,
} from "@/lib/server/reminders";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const PATCH = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const body: unknown = await request.json().catch(() => null);
  const toggle = reminderToggle.safeParse(body);
  if (toggle.success) {
    const row = await toggleReminder(userId, id, toggle.data.enabled);
    return row ? foodJson(row) : error("strength.notFound", 404);
  }
  const input = reminderInput.safeParse(body);
  if (!input.success) return error("errors.invalid_request", 400);
  const { today } = await getTargetContext(userId);
  const row = await saveReminder(userId, input.data, today, id);
  return row ? foodJson(row) : error("strength.notFound", 404);
});

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removeReminder(userId, id))
    ? new Response(null, { status: 204, headers: privateFoodHeaders })
    : error("strength.notFound", 404);
});
