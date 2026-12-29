import { aiInput, getAiSettings, saveAiSettings } from "@/lib/server/ai";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await getAiSettings(userId)));
export const PUT = wellbeingRoute(async ({ userId, error }, request) => {
  const input = aiInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return error("errors.invalid_request", 400);
  try {
    return foodJson(await saveAiSettings(userId, input.data));
  } catch {
    return error("ai.unavailable", 422);
  }
});
