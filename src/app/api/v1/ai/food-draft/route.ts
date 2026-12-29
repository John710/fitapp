import { aiText, makeFoodDraft } from "@/lib/server/ai";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  const input = aiText.safeParse(await request.json().catch(() => null));
  if (!input.success) return error("errors.invalid_request", 400);
  const draft = await makeFoodDraft(userId, input.data.text);
  return draft ? foodJson(draft) : error("ai.unavailable", 422);
});
