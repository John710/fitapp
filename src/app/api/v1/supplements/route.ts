import { foodJson } from "@/lib/server/food-catalog/http";
import { listSupplements, saveSupplement } from "@/lib/server/wellbeing/activity";
import { requestDay, wellbeingRoute } from "@/lib/server/wellbeing/http";
import { supplementInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const day = await requestDay(userId, request.nextUrl.searchParams.get("date"));
  if (!day) return error("errors.invalid_request", 400);
  const include = request.nextUrl.searchParams.get("inactive") === "true";
  return foodJson({
    date: day.date,
    today: day.today,
    items: await listSupplements(userId, day.date, include),
  });
});

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const body = supplementInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return error("errors.invalid_request", 400);
  return foodJson(await saveSupplement(userId, body.data), 201);
});
