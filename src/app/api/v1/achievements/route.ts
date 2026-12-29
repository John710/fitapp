import { listAchievements } from "@/lib/server/achievements";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await listAchievements(userId)));
