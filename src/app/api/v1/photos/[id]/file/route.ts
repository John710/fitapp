import { NextResponse } from "next/server";
import { privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { readProgressPhoto } from "@/lib/server/wellbeing/body";
import { type IdRoute, routeId, wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute<IdRoute>(async ({ userId, error }, _request, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const photo = await readProgressPhoto(userId, id);
  if (!photo) return error("wellbeing.notFound", 404);
  return new NextResponse(new Uint8Array(photo.bytes), {
    headers: {
      ...privateFoodHeaders,
      "Content-Type": photo.mime,
      "X-Content-Type-Options": "nosniff",
    },
  });
});
