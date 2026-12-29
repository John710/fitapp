import { foodJson } from "@/lib/server/food-catalog/http";
import { strengthRoute } from "@/lib/server/strength/http";
import { copyTemplate } from "@/lib/server/strength/plans";
export const POST = strengthRoute<{ params: Promise<{ key: string }> }>(
  async ({ userId, locale, error }, _, { params }) => {
    const row = await copyTemplate(userId, (await params).key, locale);
    return row ? foodJson(row, 201) : error("strength.notFound", 404);
  },
);
