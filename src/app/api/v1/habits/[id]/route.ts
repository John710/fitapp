import { NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { archiveHabit, saveHabit } from "@/lib/server/wellbeing/activity";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { habitEdit } from "@/lib/server/wellbeing/schemas";

export const PATCH = wellbeingRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const body = habitEdit.safeParse(await request.json().catch(() => null));
  if (id === null || !body.success) return error("errors.invalid_request", 400);
  const value = body.data;
  const row =
    "is_archived" in value
      ? await archiveHabit(userId, id, value.is_archived)
      : await saveHabit(userId, value, id);
  return row ? foodJson(row) : error("wellbeing.notFound", 404);
});

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  if (!(await archiveHabit(userId, id, true))) return error("wellbeing.notFound", 404);
  return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
});
