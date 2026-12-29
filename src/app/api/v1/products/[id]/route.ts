import { type NextRequest, NextResponse } from "next/server";
import { catalogError, foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { getProduct, removeProduct, updateProduct } from "@/lib/server/food-catalog/products";
import { catalogId, productInput } from "@/lib/server/food-catalog/schemas";
import { getUserLang, jsonError, parseIdParam, resolveUser } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };
const patch = productInput.partial().refine((value) => Object.keys(value).length > 0);

export async function GET(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const row = await getProduct(userId, id.data);
  return row
    ? foodJson(row)
    : jsonError("foodCatalog.productMissing", await getUserLang(userId), 404);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  const body = patch.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success)
    return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    const row = await updateProduct(userId, id.data, body.data);
    return row
      ? foodJson(row)
      : jsonError("foodCatalog.productMissing", await getUserLang(userId), 404);
  } catch (error) {
    return catalogError(userId, error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    if (await removeProduct(userId, id.data))
      return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
    return jsonError("foodCatalog.productMissing", await getUserLang(userId), 404);
  } catch (error) {
    return catalogError(userId, error);
  }
}
