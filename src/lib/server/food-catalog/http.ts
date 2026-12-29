import { NextResponse } from "next/server";
import { getUserLang, jsonError } from "@/lib/session";
import { isForeignKeyViolation, isUniqueViolation } from "@/lib/sql-errors";
import { FoodDirectoryError } from "./open-food-facts";

export const privateFoodHeaders = { "Cache-Control": "private, no-store" };

export function foodJson<T>(value: T, status = 200) {
  return NextResponse.json(value, { status, headers: privateFoodHeaders });
}

export async function catalogError(userId: number, error: unknown) {
  if (error instanceof FoodDirectoryError) {
    return jsonError(
      error.status === 429 ? "errors.rate_limited" : "foodCatalog.offUnavailable",
      await getUserLang(userId),
      error.status,
    );
  }
  if (isUniqueViolation(error))
    return jsonError("foodCatalog.duplicateBarcode", await getUserLang(userId), 409);
  if (isForeignKeyViolation(error))
    return jsonError("foodCatalog.productInRecipe", await getUserLang(userId), 409);
  throw error;
}
