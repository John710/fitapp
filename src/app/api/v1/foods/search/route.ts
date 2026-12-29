import type { NextRequest } from "next/server";
import { catalogError, foodJson } from "@/lib/server/food-catalog/http";
import { searchOff } from "@/lib/server/food-catalog/open-food-facts";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const lang = await getUserLang(userId);
  if (query.length < 2 || query.length > 80) return jsonError("errors.invalid_request", lang, 400);
  try {
    return foodJson(await searchOff(query, lang === "ru" ? "ru" : "en"));
  } catch (error) {
    return catalogError(userId, error);
  }
}
