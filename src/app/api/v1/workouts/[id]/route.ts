import { NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { strengthRoute } from "@/lib/server/strength/http";
import { workoutInput } from "@/lib/server/strength/schemas";
import { getWorkout, removeWorkout, saveWorkout } from "@/lib/server/strength/workouts";
import { type IdRoute, routeId } from "@/lib/server/wellbeing/http";
export const GET = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const row = await getWorkout(userId, id);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const PUT = strengthRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const given = workoutInput.safeParse(await request.json().catch(() => null));
  if (id === null || !given.success) return error("errors.invalid_request", 400);
  const row = await saveWorkout(userId, given.data, id);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const DELETE = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removeWorkout(userId, id))
    ? new NextResponse(null, { status: 204, headers: privateFoodHeaders })
    : error("strength.notFound", 404);
});
