import type { NextRequest } from "next/server";
import { z } from "zod";
import { addDays, diffDays } from "@/lib/dates";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getWeightOverview } from "@/lib/server/weight/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const dates = z.object({ from: diaryDate.optional(), to: diaryDate.optional() });

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const result = dates.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!result.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  const to = result.data.to ?? today;
  const from = result.data.from ?? addDays(to, -89);
  if (from > to || diffDays(from, to) > 365)
    return jsonError("errors.invalid_date_range", await getUserLang(userId), 400);
  return foodJson(await getWeightOverview(userId, today, from, to));
}
