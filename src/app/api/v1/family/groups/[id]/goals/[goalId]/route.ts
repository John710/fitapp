import { archiveFamilyGoal, familyGoalInput, saveFamilyGoal } from "@/lib/server/family";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

type Params = { params: Promise<{ id: string; goalId: string }> };

export const PATCH = wellbeingRoute<Params>(async ({ userId, error }, request, { params }) => {
  const route = await params;
  const id = routeId(route.id);
  const goalId = routeId(route.goalId);
  const input = familyGoalInput.safeParse(await request.json().catch(() => null));
  if (id === null || goalId === null || !input.success) return error("errors.invalid_request", 400);
  const value = await saveFamilyGoal(userId, id, input.data, goalId);
  return value ? foodJson({ id: value.id }) : error("family.missing", 404);
});

export const DELETE = wellbeingRoute<Params>(async ({ userId, error }, _request, { params }) => {
  const route = await params;
  const id = routeId(route.id);
  const goalId = routeId(route.goalId);
  if (id === null || goalId === null) return error("errors.invalid_request", 400);
  return (await archiveFamilyGoal(userId, id, goalId))
    ? new Response(null, { status: 204, headers: privateFoodHeaders })
    : error("family.missing", 404);
});
