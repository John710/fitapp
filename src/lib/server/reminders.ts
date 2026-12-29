import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { addDays, dateInTimeZone, parseDateOnly, utcTimestamp } from "@/lib/dates";
import { env } from "@/lib/env";
import { mealSlots } from "@/lib/food-diary";
import { t } from "@/lib/i18n-server";
import { reminderKinds } from "@/lib/reminders";
import { catalogId } from "@/lib/server/food-catalog/schemas";
import { getFoodDiaryDay } from "@/lib/server/food-diary/store";
import { notify } from "@/lib/server/notify";
import { getReport } from "@/lib/server/reports";
import { getCalendar } from "@/lib/server/strength/calendar";
import { sendTelegramReminder } from "@/lib/server/telegram";
import { getWeightOverview } from "@/lib/server/weight/store";
import { listHabits, listSupplements } from "@/lib/server/wellbeing/activity";
import { getWaterDay } from "@/lib/server/wellbeing/hydration";
import { isUniqueViolation } from "@/lib/sql-errors";
import { isoMonday } from "@/lib/strength";

const { reminderDeliveries, reminders, userProfiles, users } = schema;
const wallTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const settings = z.strictObject({
  to: wallTime.optional(),
  every_minutes: z.int().min(15).max(720).optional(),
  meal_slot: z.enum(mealSlots).optional(),
});
export const reminderInput = z
  .strictObject({
    kind: z.enum(reminderKinds),
    time_local: wallTime,
    weekday: z.int().min(1).max(7).nullable().default(null),
    ref_id: catalogId.nullable().default(null),
    channel: z.enum(["push", "telegram"]).default("push"),
    enabled: z.boolean().default(true),
    settings: settings.nullable().default(null),
  })
  .refine(
    (value) =>
      (value.kind !== "weekly_report" || value.weekday !== null) &&
      (value.kind === "habit" || value.kind === "supplement") === (value.ref_id !== null) &&
      (!value.settings?.to ||
        (value.kind === "water" &&
          Boolean(value.settings.every_minutes) &&
          value.settings.to >= value.time_local)),
  );
export const reminderToggle = z.strictObject({ enabled: z.boolean() });
type ReminderInput = z.infer<typeof reminderInput>;
type ReminderRow = typeof reminders.$inferSelect;
type Kind = (typeof reminderKinds)[number];

function payload(row: ReminderRow) {
  return {
    id: row.id,
    kind: row.kind as Kind,
    time_local: row.timeLocal,
    weekday: row.weekday,
    ref_id: row.refId,
    channel: row.channel,
    enabled: row.enabled,
    settings: row.settings ? settings.parse(JSON.parse(row.settings)) : null,
  };
}

export async function listReminders(userId: number) {
  return (await db.select().from(reminders).where(eq(reminders.userId, userId)).limit(100)).map(
    payload,
  );
}

export async function saveReminder(
  userId: number,
  input: ReminderInput,
  today: string,
  id?: number,
) {
  if (input.ref_id && input.kind === "habit") {
    if (!(await listHabits(userId, today, today)).some((row) => row.id === input.ref_id))
      return null;
  } else if (input.ref_id && input.kind === "supplement") {
    if (!(await listSupplements(userId, today)).some((row) => row.id === input.ref_id)) return null;
  }
  const set = {
    kind: input.kind,
    timeLocal: input.time_local,
    weekday: input.weekday,
    refId: input.ref_id,
    channel: input.channel,
    enabled: input.enabled,
    settings: input.settings ? JSON.stringify(input.settings) : null,
    updatedAt: utcTimestamp(),
  };
  if (id !== undefined) {
    const row = await updateReturning(
      reminders,
      reminders.id,
      id,
      set,
      eq(reminders.userId, userId),
    );
    return row ? payload(row) : null;
  }
  return payload(await insertReturning(reminders, { userId, ...set }, reminders.id));
}

export async function toggleReminder(userId: number, id: number, enabled: boolean) {
  const row = await updateReturning(
    reminders,
    reminders.id,
    id,
    { enabled, updatedAt: utcTimestamp() },
    eq(reminders.userId, userId),
  );
  return row ? payload(row) : null;
}

export async function removeReminder(userId: number, id: number) {
  return Boolean(await deleteReturning(reminders, reminders.id, id, eq(reminders.userId, userId)));
}

const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
export function reminderSlot(row: ReturnType<typeof payload>, clock: string, day: string) {
  const weekday = ((parseDateOnly(day).getUTCDay() + 6) % 7) + 1;
  if (row.weekday !== null && row.weekday !== weekday) return null;
  const start = minutes(row.time_local);
  const now = minutes(clock);
  if (row.kind === "weekly_report") return now >= start ? row.time_local.replace(":", "") : null;
  const interval = row.settings?.every_minutes;
  if (row.kind === "water" && interval && row.settings?.to) {
    return now >= start && now <= minutes(row.settings.to) && (now - start) % interval === 0
      ? clock.replace(":", "")
      : null;
  }
  return clock === row.time_local ? clock.replace(":", "") : null;
}

async function reminderBody(
  row: ReturnType<typeof payload>,
  userId: number,
  day: string,
  language: string,
) {
  if (row.kind === "water") {
    const [water, food] = await Promise.all([
      getWaterDay(userId, day, day),
      getFoodDiaryDay(userId, day),
    ]);
    if (!water.target_ml || water.total_ml >= water.target_ml || food.mode === "break") return null;
    return t("reminders.waterLeft", { amount: water.target_ml - water.total_ml }, language);
  }
  if (row.kind === "weigh_in") {
    const weight = await getWeightOverview(userId, day, day, day);
    if (weight.series.length) return null;
  }
  if (row.kind === "food_log") {
    const food = await getFoodDiaryDay(userId, day);
    const slot = row.settings?.meal_slot;
    if (
      food.mode === "break" ||
      food.entries.some((entry) => !slot || entry.meal_slot === slot) ||
      food.marks.some((entry) => !slot || entry === slot)
    )
      return null;
  }
  if (row.kind === "workout") {
    const calendar = await getCalendar(userId, day, day, day);
    const scheduled = calendar.scheduled.find((workout) => workout.status === "planned");
    return scheduled?.name ?? null;
  }
  if (row.kind === "habit" || row.kind === "supplement") {
    const items =
      row.kind === "habit"
        ? await listHabits(userId, day, day)
        : await listSupplements(userId, day);
    const item = items.find((value) => value.id === row.ref_id && !value.marked);
    return item?.name ?? null;
  }
  if (row.kind === "weekly_report") {
    const end = addDays(isoMonday(day), -1);
    const report = await getReport(userId, addDays(end, -6), end);
    return t(
      "reminders.weekStats",
      { logs: report.summary.logged_days, workouts: report.summary.workouts },
      language,
    );
  }
  if (row.kind === "morning_summary" || row.kind === "evening_summary") {
    const food = await getFoodDiaryDay(userId, day);
    return food.mode === "normal"
      ? t("reminders.dayStats", { kcal: food.totals.kcal }, language)
      : t(`reminders.kinds.${row.kind}`, {}, language);
  }
  return t(`reminders.kinds.${row.kind}`, {}, language);
}

export async function dispatchReminders(now = new Date()) {
  const rows = await db
    .select({ row: reminders, timezone: userProfiles.timezone, language: users.language })
    .from(reminders)
    .innerJoin(users, eq(users.id, reminders.userId))
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(eq(reminders.enabled, true));
  for (const { row, timezone, language } of rows) {
    const zone = timezone ?? env.DEFAULT_TIMEZONE;
    const day = dateInTimeZone(zone, now);
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(now);
    const reminder = payload(row);
    const slot = reminderSlot(reminder, clock, day);
    if (!slot) continue;
    const identity = { reminderId: row.id, fireDate: day, slot };
    try {
      await db.insert(reminderDeliveries).values({ ...identity, status: "failed" });
    } catch (error) {
      if (isUniqueViolation(error)) continue;
      throw error;
    }
    let status = "failed";
    try {
      const lang = language ?? "ru";
      const message = await reminderBody(reminder, row.userId, day, lang);
      if (message === null) status = "skipped";
      else {
        const title = t(`reminders.kinds.${reminder.kind}`, {}, lang);
        const sent =
          row.channel === "telegram"
            ? await sendTelegramReminder(row.userId, `${title}\n${message}`)
            : (
                await notify(row.userId, {
                  type: reminder.kind === "weekly_report" ? "weekly_report" : "reminder",
                  title,
                  message,
                  data: { url: reminder.kind === "weekly_report" ? "/reports" : "/" },
                  channels: ["push"],
                })
              ).push;
        if (sent) status = "sent";
      }
    } finally {
      await db
        .update(reminderDeliveries)
        .set({ status })
        .where(
          and(
            eq(reminderDeliveries.reminderId, row.id),
            eq(reminderDeliveries.fireDate, day),
            eq(reminderDeliveries.slot, slot),
          ),
        );
    }
  }
}
