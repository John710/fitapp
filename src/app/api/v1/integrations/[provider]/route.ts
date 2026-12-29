import { privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { removeIntegration } from "@/lib/server/integrations";
import { providers } from "@/lib/server/provider-api";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const DELETE = wellbeingRoute<{ params: Promise<{ provider: string }> }>(
  async ({ userId, error }, _request, { params }) => {
    const route = await params;
    const provider = providers.find((value) => value === route.provider);
    if (!provider) return error("errors.invalid_request", 400);
    await removeIntegration(userId, provider);
    return new Response(null, { status: 204, headers: privateFoodHeaders });
  },
);
