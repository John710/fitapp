import { foodJson } from "@/lib/server/food-catalog/http";
import { startIntegration } from "@/lib/server/integrations";
import { providers } from "@/lib/server/provider-api";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const POST = wellbeingRoute<{ params: Promise<{ provider: string }> }>(
  async ({ userId, error }, _request, { params }) => {
    const route = await params;
    const provider = providers.find((value) => value === route.provider);
    const started = provider ? await startIntegration(userId, provider) : null;
    return started ? foodJson(started) : error("providers.unavailable", 409);
  },
);
