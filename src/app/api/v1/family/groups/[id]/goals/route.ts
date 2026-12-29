import { familyGoalInput, getFamilyGroup, saveFamilyGoal } from "@/lib/server/family";
import { foodJson } from "@/lib/server/food-catalog/http";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const group = await getFamilyGroup(userId, id);
  return group ? foodJson(group.goals) : error("family.missing", 404);
});
export const POST = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const input = familyGoalInput.safeParse(await request.json().catch(() => null));
  if (id === null || !input.success) return error("errors.invalid_request", 400);
  const goal = await saveFamilyGoal(userId, id, input.data);
  return goal ? foodJson({ id: goal.id }, 201) : error("family.missing", 404);
});
