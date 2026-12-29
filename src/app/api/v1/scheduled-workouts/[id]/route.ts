import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { editSchedule, getSchedule } from "@/lib/server/strength/calendar";
import { strengthRoute } from "@/lib/server/strength/http";
import { scheduleInput } from "@/lib/server/strength/schemas";
import { type IdRoute, routeId } from "@/lib/server/wellbeing/http";
export const GET = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const { today } = await getTargetContext(userId);
  const row = await getSchedule(userId, id, today);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const PATCH = strengthRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const given = scheduleInput.safeParse(await request.json().catch(() => null));
  if (id === null || !given.success) return error("errors.invalid_request", 400);
  const row = await editSchedule(userId, id, given.data);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
