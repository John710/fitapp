import { z } from "zod";
import { rateLimited } from "@/lib/rate-limit";
import { foodJson } from "@/lib/server/food-catalog/http";
import {
  connectHomeAssistant,
  disconnectHomeAssistant,
  HomeAssistantError,
  haSensorsInput,
  homeAssistantSensors,
  homeAssistantState,
  saveHomeAssistantToken,
  syncHomeAssistant,
} from "@/lib/server/home-assistant";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

const token = z.string().trim().min(1).max(8192).regex(/^\S+$/);
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), token: token.optional() }),
  z.object({ action: z.literal("save-token"), token }),
  z.object({ action: z.literal("connect"), sensors: haSensorsInput, token: token.optional() }),
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("disconnect") }),
]);

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  if (request.headers.has("authorization")) return error("errors.not_allowed", 403);
  if (request.nextUrl.searchParams.get("view") === "sensors") {
    if (rateLimited(`home-assistant-list:${userId}`, 10))
      return error("errors.too_many_requests", 429);
    try {
      return foodJson({ sensors: await homeAssistantSensors(userId) });
    } catch (failure) {
      if (failure instanceof HomeAssistantError) {
        return error(`homeAssistant.${failure.reason}`, 409);
      }
      throw failure;
    }
  }
  return foodJson(await homeAssistantState(userId));
});

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  if (request.headers.has("authorization")) return error("errors.not_allowed", 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("errors.invalid_request", 400);
  if (rateLimited(`home-assistant:${userId}`, 10)) return error("errors.too_many_requests", 429);
  try {
    const value = parsed.data;
    switch (value.action) {
      case "list":
        return foodJson({ sensors: await homeAssistantSensors(userId, value.token) });
      case "save-token":
        await saveHomeAssistantToken(userId, value.token);
        break;
      case "connect":
        await connectHomeAssistant(userId, value.sensors, value.token);
        break;
      case "sync":
        await syncHomeAssistant(userId);
        break;
      case "disconnect":
        await disconnectHomeAssistant(userId);
        break;
    }
    return foodJson(await homeAssistantState(userId));
  } catch (failure) {
    if (failure instanceof HomeAssistantError) return error(`homeAssistant.${failure.reason}`, 409);
    throw failure;
  }
});
