import { type NextRequest, NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import {
  getRecipe,
  RecipeIngredientsError,
  removeRecipe,
  saveRecipe,
} from "@/lib/server/food-catalog/recipes";
import { catalogId, recipeInput } from "@/lib/server/food-catalog/schemas";
import { getUserLang, jsonError, parseIdParam, resolveUser } from "@/lib/session";
import { isForeignKeyViolation } from "@/lib/sql-errors";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const result = await getRecipe(userId, id.data);
  return result
    ? foodJson(result)
    : jsonError("foodCatalog.recipeMissing", await getUserLang(userId), 404);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  const body = recipeInput.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success)
    return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    const result = await saveRecipe(userId, body.data, id.data);
    return result
      ? foodJson(result)
      : jsonError("foodCatalog.recipeMissing", await getUserLang(userId), 404);
  } catch (error) {
    if (error instanceof RecipeIngredientsError || isForeignKeyViolation(error)) {
      return jsonError("foodCatalog.ingredientMissing", await getUserLang(userId), 422);
    }
    throw error;
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  if (await removeRecipe(userId, id.data))
    return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
  return jsonError("foodCatalog.recipeMissing", await getUserLang(userId), 404);
}
