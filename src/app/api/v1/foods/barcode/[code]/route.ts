import type { NextRequest } from "next/server";
import { catalogError, foodJson } from "@/lib/server/food-catalog/http";
import { lookupOffBarcode } from "@/lib/server/food-catalog/open-food-facts";
import { findProductByBarcode } from "@/lib/server/food-catalog/products";
import { barcodeSchema } from "@/lib/server/food-catalog/schemas";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const code = barcodeSchema.safeParse((await params).code);
  const lang = await getUserLang(userId);
  if (!code.success) return jsonError("errors.invalid_request", lang, 400);
  try {
    const local = await findProductByBarcode(userId, code.data);
    if (local) return foodJson({ product: local, external: null });
    const external = await lookupOffBarcode(code.data, lang === "ru" ? "ru" : "en");
    return external
      ? foodJson({ product: null, external })
      : jsonError("foodCatalog.productMissing", lang, 404);
  } catch (error) {
    return catalogError(userId, error);
  }
}
