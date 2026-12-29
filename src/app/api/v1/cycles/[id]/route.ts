import { NextResponse } from "next/server";
import { z } from "zod";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { finishCycle, getCycle, removeCycle } from "@/lib/server/strength/calendar";
import { strengthRoute } from "@/lib/server/strength/http";
import { type IdRoute, routeId } from "@/lib/server/wellbeing/http";

const patch = z.strictObject({ status: z.enum(["completed", "abandoned"]) });
export const GET = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const row = await getCycle(userId, id);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const PATCH = strengthRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const given = patch.safeParse(await request.json().catch(() => null));
  if (id === null || !given.success) return error("errors.invalid_request", 400);
  const row = await finishCycle(userId, id, given.data.status);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const DELETE = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removeCycle(userId, id))
    ? new NextResponse(null, { status: 204, headers: privateFoodHeaders })
    : error("strength.notFound", 404);
});
