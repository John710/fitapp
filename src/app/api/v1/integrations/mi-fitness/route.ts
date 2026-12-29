import { sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { schema } from "@/db/index";
import { upsert } from "@/db/upsert";
import { type MiReading, miMetrics, validMiReading } from "@/lib/mi-fitness";
import { importActivity, importedActivityInput } from "@/lib/server/activity";
import { foodJson } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { dailyHealthInput, saveDailyHealthMetric } from "@/lib/server/health-metrics";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const input = z.strictObject({
  readings: z
    .array(
      z
        .strictObject({ date: diaryDate, metric: z.enum(miMetrics), value: z.number() })
        .refine(validMiReading),
    )
    .max(400),
  activities: z.array(importedActivityInput).max(100),
});

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { profile } = await getTargetContext(resolved.user.userId);
  return foodJson({ timezone: profile.timezone });
}

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const lang = await getUserLang(userId);
  const reader = request.body?.getReader();
  if (!reader) return jsonError("errors.invalid_request", lang, 400);
  let bytes = 0;
  let body = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let parsed: z.ZodSafeParseResult<z.infer<typeof input>>;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      bytes += chunk.value.byteLength;
      if (bytes > 128 * 1024) {
        await reader.cancel();
        return jsonError("errors.invalid_request", lang, 413);
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    parsed = input.safeParse(JSON.parse(body + decoder.decode()));
  } catch {
    return jsonError("errors.invalid_request", lang, 400);
  } finally {
    reader.releaseLock();
  }
  if (!parsed.success) return jsonError("errors.invalid_request", lang, 400);
  const { readings, activities } = parsed.data;
  const { today } = await getTargetContext(userId);
  const daily = new Map<string, Partial<Record<MiReading["metric"], number>>>();
  const { sleepEntries, weightEntries } = schema;
  for (const { date, metric, value } of readings) {
    if (date > today) continue;
    if (metric === "sleep_min") {
      await upsert(
        sleepEntries,
        { userId, wakeDate: date, durationMin: value, source: "xiaomi" },
        [sleepEntries.userId, sleepEntries.wakeDate],
        { durationMin: sql`${sleepEntries.durationMin}` },
      );
    } else if (metric === "weight_kg") {
      await upsert(
        weightEntries,
        { userId, measuredOn: date, weightKg: value.toFixed(2), source: "health" },
        [weightEntries.userId, weightEntries.measuredOn],
        { weightKg: sql`${weightEntries.weightKg}` },
      );
    } else {
      const fields = daily.get(date) ?? {};
      fields[metric] = value;
      daily.set(date, fields);
    }
  }
  for (const [date, metrics] of daily) {
    const entry = dailyHealthInput.parse({ date, ...metrics });
    await saveDailyHealthMetric(userId, entry, "xiaomi");
  }
  for (const activity of activities) {
    if (activity.performed_on <= today) await importActivity(userId, "xiaomi", activity, true);
  }
  return foodJson({ ok: true });
}
