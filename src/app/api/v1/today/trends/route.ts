import { getDashboardTrends } from "@/lib/server/dashboard-trends";
import { foodJson } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const days = request.nextUrl.searchParams.get("days") ?? "7";
  if (days !== "7" && days !== "30") return error("errors.invalid_date_range", 400);
  return foodJson(await getDashboardTrends(userId, days === "7" ? 7 : 30));
});
