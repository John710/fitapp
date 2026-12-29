import { type NextRequest, NextResponse } from "next/server";
import { calculateNutritionTarget } from "@/lib/server/nutrition-targets/calculator";
import { calculationInput } from "@/lib/server/nutrition-targets/schemas";
import { getLatestWeight, getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const parsed = calculationInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { profile, today } = await getTargetContext(userId);
  const weight = parsed.data.weight_kg ?? (await getLatestWeight(userId, today));
  const result = calculateNutritionTarget(profile, today, parsed.data, weight);
  if (result.error) return jsonError(result.error, await getUserLang(userId), 422);
  return NextResponse.json(result.preview, { headers: { "Cache-Control": "private, no-store" } });
}
