import type { NextRequest } from "next/server";
import { dateInTimeZone } from "@/lib/dates";
import { importActivity } from "@/lib/server/activity";
import { foodJson } from "@/lib/server/food-catalog/http";
import { healthInput, saveDailyHealthMetric } from "@/lib/server/health-metrics";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { saveWeight } from "@/lib/server/weight/store";
import { saveSleep } from "@/lib/server/wellbeing/checkins";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const maxBody = 1024 * 1024;

async function readBody(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) return { payload: null };
  let size = 0;
  let json = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > maxBody) {
        await reader.cancel();
        return { tooLarge: true } as const;
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    return { payload: JSON.parse(json + decoder.decode()) as unknown };
  } catch {
    return { payload: null };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId, viaApiToken } = resolved.user;
  const lang = await getUserLang(userId);
  if (!viaApiToken) return jsonError("errors.invalid_token", lang, 403);
  if (Number(request.headers.get("content-length")) > maxBody)
    return jsonError("errors.invalid_request", lang, 413);
  const body = await readBody(request);
  if ("tooLarge" in body) return jsonError("errors.invalid_request", lang, 413);
  const parsed = healthInput.safeParse(body.payload);
  if (!parsed.success) return jsonError("errors.invalid_request", lang, 400);
  const { source, daily, sleep, weight, activities } = parsed.data;
  const { profile, today } = await getTargetContext(userId);
  const { timezone } = profile;
  if (
    sleep.some(({ bedtime_at, wake_at, wake_date }) => {
      if (!bedtime_at || !wake_at) return false;
      const wake = new Date(wake_at);
      const interval = wake.getTime() - new Date(bedtime_at).getTime();
      return (
        interval < 60_000 || interval > 86_400_000 || dateInTimeZone(timezone, wake) !== wake_date
      );
    })
  )
    return jsonError("errors.invalid_request", lang, 400);
  for (const entry of daily) await saveDailyHealthMetric(userId, entry, source);
  for (const { wake_date, ...entry } of sleep)
    await saveSleep(userId, wake_date, timezone, entry, source);
  for (const activity of activities) await importActivity(userId, source, activity);
  let insertedWeight = 0;
  for (const row of weight) {
    if (
      await saveWeight(
        userId,
        { measured_on: row.date, weight_kg: row.weight_kg, note: null },
        today,
        "health",
      )
    )
      insertedWeight++;
  }
  return foodJson({
    daily: { processed: daily.length },
    sleep: { processed: sleep.length },
    activities: { applied: activities.length },
    weight: { applied: insertedWeight, skipped: weight.length - insertedWeight },
  });
}
