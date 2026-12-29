import { acceptFamilyInvite } from "@/lib/server/family";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute<{ params: Promise<{ code: string }> }>(
  async ({ userId, error }, _request, { params }) => {
    const { code } = await params;
    if (!/^[\w-]{32}$/.test(code)) return error("errors.invalid_request", 400);
    const group = await acceptFamilyInvite(userId, code);
    return group ? foodJson(group) : error("family.inviteMissing", 404);
  },
);
