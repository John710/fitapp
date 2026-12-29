import { makeFoodDraft } from "@/lib/server/ai";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute(async ({ userId, error }) => {
  const draft = await makeFoodDraft(userId, "100 g apple", true);
  return draft ? foodJson({ ok: true }) : error("ai.unavailable", 422);
});
