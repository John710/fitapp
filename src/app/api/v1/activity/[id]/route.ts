import { activityEdit, editActivity, removeActivity } from "@/lib/server/activity";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const PATCH = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const input = activityEdit.safeParse(await request.json().catch(() => null));
  if (id === null || !input.success) return error("errors.invalid_request", 400);
  const result = await editActivity(userId, id, input.data);
  return result ? foodJson(result) : error("strength.notFound", 404);
});

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removeActivity(userId, id))
    ? new Response(null, { status: 204, headers: privateFoodHeaders })
    : error("strength.notFound", 404);
});
