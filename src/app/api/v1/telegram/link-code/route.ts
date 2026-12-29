import { foodJson } from "@/lib/server/food-catalog/http";
import { makeTelegramCode } from "@/lib/server/telegram";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute(async ({ userId, error }) => {
  const link = await makeTelegramCode(userId);
  return link ? foodJson(link, 201) : error("telegram.unavailable", 409);
});
