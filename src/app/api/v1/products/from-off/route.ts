import type { NextRequest } from "next/server";
import { z } from "zod";
import { catalogError, foodJson } from "@/lib/server/food-catalog/http";
import { lookupOffBarcode } from "@/lib/server/food-catalog/open-food-facts";
import { createProduct, findProductByBarcode } from "@/lib/server/food-catalog/products";
import { barcodeSchema } from "@/lib/server/food-catalog/schemas";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const body = z
    .strictObject({ barcode: barcodeSchema })
    .safeParse(await request.json().catch(() => null));
  const lang = await getUserLang(userId);
  if (!body.success) return jsonError("errors.invalid_request", lang, 400);
  try {
    const local = await findProductByBarcode(userId, body.data.barcode);
    if (local) return foodJson(local);
    const external = await lookupOffBarcode(body.data.barcode, lang === "ru" ? "ru" : "en");
    if (!external) return jsonError("foodCatalog.productMissing", lang, 404);
    return foodJson(await createProduct(userId, external, "off"), 201);
  } catch (error) {
    return catalogError(userId, error);
  }
}
