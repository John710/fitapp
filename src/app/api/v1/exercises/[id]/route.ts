import { NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { getExercise, removeExercise, saveExercise } from "@/lib/server/strength/catalogue";
import { strengthRoute } from "@/lib/server/strength/http";
import { customExerciseInput } from "@/lib/server/strength/schemas";
import { type IdRoute, routeId } from "@/lib/server/wellbeing/http";

const patch = customExerciseInput.partial().refine((value) => Object.keys(value).length > 0);
export const GET = strengthRoute<IdRoute>(async ({ userId, locale, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const row = await getExercise(userId, id, locale);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const PATCH = strengthRoute<IdRoute>(
  async ({ userId, locale, error }, request, { params }) => {
    const id = routeId((await params).id);
    const given = patch.safeParse(await request.json().catch(() => null));
    if (id === null || !given.success) return error("errors.invalid_request", 400);
    const row = await saveExercise(userId, locale, given.data, id);
    return row ? foodJson(row) : error("strength.notFound", 404);
  },
);
export const DELETE = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removeExercise(userId, id))
    ? new NextResponse(null, { status: 204, headers: privateFoodHeaders })
    : error("strength.notFound", 404);
});
