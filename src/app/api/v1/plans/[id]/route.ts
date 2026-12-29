import { NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { strengthRoute } from "@/lib/server/strength/http";
import { editPlan, getPlan, removePlan, savePlan } from "@/lib/server/strength/plans";
import { planInput, planPatch } from "@/lib/server/strength/schemas";
import { type IdRoute, routeId } from "@/lib/server/wellbeing/http";
export const GET = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const row = await getPlan(userId, id);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const PUT = strengthRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const given = planInput.safeParse(await request.json().catch(() => null));
  if (id === null || !given.success) return error("errors.invalid_request", 400);
  const row = await savePlan(userId, given.data, id);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const PATCH = strengthRoute<IdRoute>(async ({ userId, error }, request, { params }) => {
  const id = routeId((await params).id);
  const raw = await request.json().catch(() => null);
  if (id === null) return error("errors.invalid_request", 400);
  const full = planInput.safeParse(raw);
  if (full.success) {
    const row = await savePlan(userId, full.data, id);
    return row ? foodJson(row) : error("strength.notFound", 404);
  }
  const given = planPatch.safeParse(raw);
  if (!given.success) return error("errors.invalid_request", 400);
  const row = await editPlan(userId, id, given.data);
  return row ? foodJson(row) : error("strength.notFound", 404);
});
export const DELETE = strengthRoute<IdRoute>(async ({ userId, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  return (await removePlan(userId, id))
    ? new NextResponse(null, { status: 204, headers: privateFoodHeaders })
    : error("strength.notFound", 404);
});
