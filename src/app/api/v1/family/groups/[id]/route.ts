import { z } from "zod";
import {
  getFamilyGroup,
  groupInput,
  removeFamilyGroup,
  removeFamilyMember,
  renameFamilyGroup,
  transferFamilyGroup,
} from "@/lib/server/family";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { catalogId } from "@/lib/server/food-catalog/schemas";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

const actionInput = z.union([
  groupInput,
  z.strictObject({ action: z.enum(["remove", "transfer"]), member_id: catalogId }),
  z.strictObject({ action: z.literal("leave") }),
]);

export const GET = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const group = await getFamilyGroup(userId, id);
  return group ? foodJson(group) : error("family.missing", 404);
});

export const PATCH = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const input = actionInput.safeParse(await request.json().catch(() => null));
  if (id === null || !input.success) return error("errors.invalid_request", 400);
  const values = input.data;
  const updated =
    "name" in values
      ? await renameFamilyGroup(userId, id, values.name)
      : values.action === "transfer"
        ? await transferFamilyGroup(userId, id, values.member_id)
        : await removeFamilyMember(userId, id, "member_id" in values ? values.member_id : userId);
  return updated ? foodJson({ ok: true }) : error("family.missing", 404);
});

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removeFamilyGroup(userId, id))
    ? new Response(null, { status: 204, headers: privateFoodHeaders })
    : error("family.missing", 404);
});
