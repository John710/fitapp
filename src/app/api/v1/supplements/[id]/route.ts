import { NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { removeSupplement, saveSupplement } from "@/lib/server/wellbeing/activity";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { supplementInput } from "@/lib/server/wellbeing/schemas";

const update = supplementInput.partial().refine((value) => Object.keys(value).length > 0);

export const PATCH = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const body = update.safeParse(await request.json().catch(() => null));
  if (id === null || !body.success) return error("errors.invalid_request", 400);
  const value = body.data;
  const row = await saveSupplement(userId, value, id);
  return row ? foodJson(row) : error("wellbeing.notFound", 404);
});

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  if (!(await removeSupplement(userId, id))) return error("wellbeing.notFound", 404);
  return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
});
