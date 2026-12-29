import { NextResponse } from "next/server";
import { privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { removeWater } from "@/lib/server/wellbeing/hydration";

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  if (!(await removeWater(userId, id))) return error("wellbeing.notFound", 404);
  return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
});
