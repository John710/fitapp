import { type NextRequest, NextResponse } from "next/server";
import type { TargetValues } from "@/lib/nutrition-targets";
import { calculateNutritionTarget } from "@/lib/server/nutrition-targets/calculator";
import { targetDay, targetUpdate } from "@/lib/server/nutrition-targets/schemas";
import {
  getLatestWeight,
  getNutritionTargetHistory,
  getTargetContext,
  saveNutritionTarget,
} from "@/lib/server/nutrition-targets/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const day = targetDay.optional().safeParse(request.nextUrl.searchParams.get("date") ?? undefined);
  if (!day.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  return NextResponse.json(await getNutritionTargetHistory(userId, today, day.data), { headers });
}

export async function PUT(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const parsed = targetUpdate.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);

  const { profile, today } = await getTargetContext(userId);
  const input = parsed.data;
  const metadata = {
    effective_from: input.effective_from ?? today,
    fiber_g: input.fiber_g ?? null,
    source: input.source,
  };
  if (input.source === "manual") {
    const { kcal, protein_g, carbs_g, fat_g } = input;
    return NextResponse.json(
      await saveNutritionTarget(userId, { ...metadata, kcal, protein_g, carbs_g, fat_g }, null),
      { headers },
    );
  }

  const weight = input.calculation.weight_kg ?? (await getLatestWeight(userId, today));
  const result = calculateNutritionTarget(profile, today, input.calculation, weight);
  if (result.error) return jsonError(result.error, await getUserLang(userId), 422);

  const { values } = result.preview;
  if (
    (Object.keys(values) as (keyof TargetValues)[]).some(
      (key) => values[key] !== input.expected[key],
    )
  ) {
    return jsonError("nutritionTargets.previewChanged", await getUserLang(userId), 409);
  }
  return NextResponse.json(
    await saveNutritionTarget(userId, { ...metadata, ...values }, JSON.stringify(result.snapshot)),
    { headers },
  );
}
