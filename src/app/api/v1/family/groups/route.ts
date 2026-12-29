import { createFamilyGroup, groupInput, listFamilyGroups } from "@/lib/server/family";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await listFamilyGroups(userId)));
export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const given = groupInput.safeParse(await request.json().catch(() => null));
  if (!given.success) return error("errors.invalid_request", 400);
  return foodJson(await createFamilyGroup(userId, given.data.name), 201);
});
