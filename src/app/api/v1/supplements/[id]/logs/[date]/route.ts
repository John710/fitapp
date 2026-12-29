import { NextResponse } from "next/server";
import { privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { setSupplementMark } from "@/lib/server/wellbeing/activity";
import { type LogRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

function mark(enabled: boolean) {
  return wellbeingRoute<LogRoute>(async ({ userId, error }, _request, { params }) => {
    const route = await params;
    const id = routeId(route.id);
    const date = diaryDate.safeParse(route.date);
    if (id === null || !date.success) return error("errors.invalid_request", 400);
    if (!(await setSupplementMark(userId, id, date.data, enabled)))
      return error("wellbeing.notFound", 404);
    return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
  });
}
export const PUT = mark(true);
export const DELETE = mark(false);
