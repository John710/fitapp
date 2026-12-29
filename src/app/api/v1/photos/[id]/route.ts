import { NextResponse } from "next/server";
import { privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { removeProgressPhoto } from "@/lib/server/wellbeing/body";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const DELETE = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  if (!(await removeProgressPhoto(userId, id))) return error("wellbeing.notFound", 404);
  return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
});
