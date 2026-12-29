import type { NextRequest } from "next/server";
import { z } from "zod";
import { mealSlots } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getFoodDiaryDay, repeatMeal } from "@/lib/server/food-diary/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const repeatInput = z.object({ date: diaryDate, meal: z.enum(mealSlots), request_id: z.uuid() });

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const body = repeatInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { date, meal, request_id } = body.data;
  const result = await repeatMeal(userId, date, meal, request_id);
  if (result !== "copied") {
    return jsonError(
      result === "empty" ? "experience.nothingToRepeat" : "experience.repeatUnavailable",
      await getUserLang(userId),
      422,
    );
  }
  return foodJson(await getFoodDiaryDay(userId, date));
}
