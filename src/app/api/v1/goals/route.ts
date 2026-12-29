import type { NextRequest } from "next/server";
import { createFitnessGoal, fitnessGoalInput, listFitnessGoals } from "@/lib/server/fitness-goals";
import { foodJson } from "@/lib/server/food-catalog/http";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { goalInput, weightError } from "@/lib/server/weight/http";
import { createWeightGoal, listWeightGoals } from "@/lib/server/weight/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const includeArchived = request.nextUrl.searchParams.get("includeArchived") === "true";
  const weight = await listWeightGoals(userId, includeArchived);
  if (request.nextUrl.searchParams.get("type") === "weight") return foodJson(weight);
  const { today } = await getTargetContext(userId);
  return foodJson([...weight, ...(await listFitnessGoals(userId, today, includeArchived))]);
}

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const payload: unknown = await request.json().catch(() => null);
  const fitness = fitnessGoalInput.safeParse(payload);
  if (fitness.success) {
    const { today } = await getTargetContext(userId);
    const created = await createFitnessGoal(userId, today, fitness.data);
    return created
      ? foodJson(created, 201)
      : jsonError("errors.invalid_request", await getUserLang(userId), 400);
  }
  const input = goalInput.safeParse(payload);
  if (!input.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  if (input.data.target_date && input.data.target_date < today)
    return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  try {
    const goal = await createWeightGoal(userId, today, input.data);
    return goal
      ? foodJson(goal, 201)
      : jsonError("weightLog.goalExists", await getUserLang(userId), 409);
  } catch (error) {
    return weightError(userId, error);
  }
}
