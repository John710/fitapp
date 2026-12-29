import { foodJson } from "@/lib/server/food-catalog/http";
import { syncIntegration } from "@/lib/server/integrations";
import { providers } from "@/lib/server/provider-api";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute<{ params: Promise<{ provider: string }> }>(
  async ({ userId, error }, _request, { params }) => {
    const route = await params;
    const provider = providers.find((value) => value === route.provider);
    if (!provider) return error("errors.invalid_request", 400);
    const result = await syncIntegration(userId, provider);
    if (!result || result.status === "failed") return error("providers.unavailable", 409);
    return foodJson(result);
  },
);
