import { setFamilyShares, sharesInput } from "@/lib/server/family";
import { foodJson } from "@/lib/server/food-catalog/http";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const PUT = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const input = sharesInput.safeParse(await request.json().catch(() => null));
  if (id === null || !input.success) return error("errors.invalid_request", 400);
  const group = await setFamilyShares(userId, id, input.data);
  return group ? foodJson(group.shares) : error("family.missing", 404);
});
