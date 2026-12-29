import { foodJson } from "@/lib/server/food-catalog/http";
import { strengthRoute } from "@/lib/server/strength/http";
import { listTemplates } from "@/lib/server/strength/plans";
export const GET = strengthRoute(async ({ locale }) => foodJson(await listTemplates(locale)));
