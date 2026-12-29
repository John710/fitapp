import type { NextRequest } from "next/server";
import { z } from "zod";
import { foodJson } from "@/lib/server/food-catalog/http";
import { readDiaryMode, saveDiaryMode } from "@/lib/server/food-diary/day-modes";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getFoodDiaryDay } from "@/lib/server/food-diary/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

type Params = { params: Promise<{ date: string }> };
const input = z.strictObject({
  mode: z.enum(["normal", "soft", "break"]),
  label: z.string().trim().max(120).optional(),
});

export async function GET(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const date = diaryDate.safeParse((await params).date);
  if (!date.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  return foodJson(await readDiaryMode(userId, date.data));
}

async function change(request: NextRequest, { params }: Params, clear: boolean) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const date = diaryDate.safeParse((await params).date);
  const body = input.safeParse(clear ? { mode: "normal" } : await request.json().catch(() => null));
  if (!date.success || !body.success)
    return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  await saveDiaryMode(userId, date.data, body.data.mode, body.data.label ?? null);
  return foodJson(await getFoodDiaryDay(userId, date.data));
}

export const PUT = (request: NextRequest, params: Params) => change(request, params, false);
export const DELETE = (request: NextRequest, params: Params) => change(request, params, true);
