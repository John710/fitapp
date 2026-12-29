import { foodJson } from "@/lib/server/food-catalog/http";
import { listCycles, startCycle } from "@/lib/server/strength/calendar";
import { strengthRoute } from "@/lib/server/strength/http";
import { cycleInput } from "@/lib/server/strength/schemas";
export const GET = strengthRoute(async ({ userId }) => foodJson(await listCycles(userId)));
export const POST = strengthRoute(async ({ userId, error }, request) => {
  const given = cycleInput.safeParse(await request.json().catch(() => null));
  return given.success
    ? foodJson(await startCycle(userId, given.data), 201)
    : error("errors.invalid_request", 400);
});
