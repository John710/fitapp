import type { NextRequest } from "next/server";
import { z } from "zod";
import { catalogError, foodJson } from "@/lib/server/food-catalog/http";
import { createProduct, listProducts } from "@/lib/server/food-catalog/products";
import { productInput } from "@/lib/server/food-catalog/schemas";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const filters = z.object({
  q: z.string().trim().max(100).default(""),
  filter: z.enum(["", "favorite", "recent", "frequent"]).default(""),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
});

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { user } = resolved;
  const query = filters.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success)
    return jsonError("errors.invalid_request", await getUserLang(user.userId), 400);
  const { q, filter, offset } = query.data;
  return foodJson(await listProducts(user.userId, q, filter, offset));
}

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const body = productInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    return foodJson(await createProduct(userId, body.data), 201);
  } catch (error) {
    return catalogError(userId, error);
  }
}
