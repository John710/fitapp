import type { NextRequest } from "next/server";
import { z } from "zod";
import { mealSlots } from "@/lib/food-diary";
import { foodJson } from "@/lib/server/food-catalog/http";
import { saveMealMark } from "@/lib/server/food-diary/day-modes";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getFoodDiaryDay } from "@/lib/server/food-diary/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

type Params = { params: Promise<{ date: string; slot: string }> };
const route = z.object({ date: diaryDate, slot: z.enum(mealSlots) });

async function change(request: NextRequest, { params }: Params, checked: boolean) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const parsed = route.safeParse(await params);
  if (!parsed.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { date, slot } = parsed.data;
  await saveMealMark(userId, date, slot, checked);
  return foodJson(await getFoodDiaryDay(userId, date));
}

export const PUT = (request: NextRequest, params: Params) => change(request, params, true);
export const DELETE = (request: NextRequest, params: Params) => change(request, params, false);
