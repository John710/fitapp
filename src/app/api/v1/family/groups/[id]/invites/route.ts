import { inviteFamilyMember } from "@/lib/server/family";
import { foodJson } from "@/lib/server/food-catalog/http";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const invite = await inviteFamilyMember(userId, id);
  return invite ? foodJson(invite, 201) : error("family.missing", 404);
});
