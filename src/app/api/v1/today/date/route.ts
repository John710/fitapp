import type { NextRequest } from "next/server";
import { foodJson } from "@/lib/server/food-catalog/http";
import { readDiaryMode } from "@/lib/server/food-diary/day-modes";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const selected = diaryDate
    .optional()
    .safeParse(request.nextUrl.searchParams.get("date") ?? undefined);
  if (!selected.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today, profile } = await getTargetContext(userId);
  const date = selected.data ?? today;
  const { mode } = await readDiaryMode(userId, date);
  const hour = Number(
    new Intl.DateTimeFormat("en", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: profile.timezone,
    }).format(),
  );
  return foodJson({ date, mode, meal: hour < 11 ? "breakfast" : hour < 16 ? "lunch" : "dinner" });
}
