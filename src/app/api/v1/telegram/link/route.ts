import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { getTelegramLink, unlinkTelegram } from "@/lib/server/telegram";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await getTelegramLink(userId)));
export const DELETE = wellbeingRoute(async ({ userId }) => {
  await unlinkTelegram(userId);
  return new Response(null, { status: 204, headers: privateFoodHeaders });
});
