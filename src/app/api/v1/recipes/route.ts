import type { NextRequest } from "next/server";
import { foodJson } from "@/lib/server/food-catalog/http";
import { listRecipes, RecipeIngredientsError, saveRecipe } from "@/lib/server/food-catalog/recipes";
import { recipeInput } from "@/lib/server/food-catalog/schemas";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";
import { isForeignKeyViolation } from "@/lib/sql-errors";

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  return foodJson(await listRecipes(resolved.user.userId));
}

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const body = recipeInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    return foodJson(await saveRecipe(userId, body.data), 201);
  } catch (error) {
    if (error instanceof RecipeIngredientsError || isForeignKeyViolation(error)) {
      return jsonError("foodCatalog.ingredientMissing", await getUserLang(userId), 422);
    }
    throw error;
  }
}
