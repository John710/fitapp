import { foodJson } from "@/lib/server/food-catalog/http";
import { listIntegrations } from "@/lib/server/integrations";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await listIntegrations(userId)));
