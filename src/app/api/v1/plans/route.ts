import { foodJson } from "@/lib/server/food-catalog/http";
import { strengthRoute } from "@/lib/server/strength/http";
import { listPlans, savePlan } from "@/lib/server/strength/plans";
import { planInput } from "@/lib/server/strength/schemas";
export const GET = strengthRoute(async ({ userId }, request) =>
  foodJson(await listPlans(userId, request.nextUrl.searchParams.get("archived") === "true")),
);
export const POST = strengthRoute(async ({ userId, error }, request) => {
  const given = planInput.safeParse(await request.json().catch(() => null));
  return given.success
    ? foodJson(await savePlan(userId, given.data), 201)
    : error("errors.invalid_request", 400);
});
