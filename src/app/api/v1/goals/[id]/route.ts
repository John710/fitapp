import { type NextRequest, NextResponse } from "next/server";
import {
  fitnessGoalPatch,
  getFitnessGoal,
  removeFitnessGoal,
  updateFitnessGoal,
} from "@/lib/server/fitness-goals";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { catalogId } from "@/lib/server/food-catalog/schemas";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { goalUpdate, weightError } from "@/lib/server/weight/http";
import { getWeightGoal, removeWeightGoal, updateWeightGoal } from "@/lib/server/weight/store";
import { getUserLang, jsonError, parseIdParam, resolveUser } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  const goal =
    (await getWeightGoal(userId, id.data)) ?? (await getFitnessGoal(userId, id.data, today));
  return goal ? foodJson(goal) : jsonError("weightLog.goalMissing", await getUserLang(userId), 404);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  const payload: unknown = await request.json().catch(() => null);
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  if (!(await getWeightGoal(userId, id.data))) {
    const input = fitnessGoalPatch.safeParse(payload);
    if (!input.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
    const goal = await updateFitnessGoal(userId, id.data, today, input.data);
    return goal
      ? foodJson(goal)
      : jsonError("weightLog.goalMissing", await getUserLang(userId), 404);
  }
  const input = goalUpdate.safeParse(payload);
  if (!input.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    const goal = await updateWeightGoal(userId, id.data, today, input.data);
    return goal
      ? foodJson(goal)
      : jsonError("weightLog.goalMissing", await getUserLang(userId), 404);
  } catch (error) {
    return weightError(userId, error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = catalogId.safeParse(parseIdParam((await params).id));
  if (!id.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    if (!(await removeWeightGoal(userId, id.data)) && !(await removeFitnessGoal(userId, id.data)))
      return jsonError("weightLog.goalMissing", await getUserLang(userId), 404);
    return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
  } catch (error) {
    return weightError(userId, error);
  }
}
