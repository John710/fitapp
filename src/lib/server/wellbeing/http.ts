import type { NextRequest } from "next/server";
import { catalogId } from "@/lib/server/food-catalog/schemas";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

type Scope = {
  userId: number;
  error: (
    code: string,
    status: number,
  ) => ReturnType<typeof jsonError> | Promise<ReturnType<typeof jsonError>>;
};
type Handler<P> = (scope: Scope, request: NextRequest, context: P) => Promise<Response>;
export type IdRoute = { params: Promise<{ id: string }> };
export type DayRoute = { params: Promise<{ date: string }> };
export type LogRoute = { params: Promise<{ id: string; date: string }> };

export function wellbeingRoute<P = unknown>(handler: Handler<P>) {
  return async (request: NextRequest, context: P) => {
    const resolved = await resolveUser(request);
    if (!resolved.user) return resolved.response;
    const { userId } = resolved.user;
    const error = async (code: string, status: number) =>
      jsonError(code, await getUserLang(userId), status);
    return handler({ userId, error }, request, context);
  };
}

export async function requestDay(userId: number, requested: string | null) {
  const { today, profile } = await getTargetContext(userId);
  const date = diaryDate.safeParse(requested ?? today);
  return date.success ? { today, date: date.data, timezone: profile.timezone } : null;
}

export function routeId(value: string) {
  const result = catalogId.safeParse(/^\d+$/.test(value) ? Number(value) : NaN);
  return result.success ? result.data : null;
}
