import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import type { z } from "zod";
import { deleteReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { insertId, transaction, write } from "@/db/transactions";
import { addDays, utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import { isoMonday, strengthSuggestion } from "@/lib/strength";
import { StrengthError } from "./errors";
import { getPlan, planExercisePayload } from "./plans";
import type { cycleInput, scheduleInput } from "./schemas";
import { getExerciseHistory } from "./workouts";

const { cycles, scheduledWorkouts, planExercises, workoutSessions } = schema;
const ownCycle = (userId: number, id: number) => and(eq(cycles.userId, userId), eq(cycles.id, id));

function cyclePayload(row: typeof cycles.$inferSelect) {
  return {
    id: row.id,
    plan_id: row.planId,
    name: row.name,
    start_date: row.startDate,
    weeks: row.weeks,
    status: row.status,
    completed_at: row.completedAt,
  };
}

function schedulePayload(row: typeof scheduledWorkouts.$inferSelect) {
  return {
    id: row.id,
    cycle_id: row.cycleId,
    plan_day_id: row.planDayId,
    name: row.name,
    scheduled_on: row.scheduledOn,
    week_number: row.weekNumber,
    status: row.status,
    original_on: row.originalOn,
  };
}

export async function listCycles(userId: number) {
  return (
    await db
      .select()
      .from(cycles)
      .where(eq(cycles.userId, userId))
      .orderBy(desc(cycles.id))
      .limit(200)
  ).map(cyclePayload);
}

export async function getCycle(userId: number, id: number) {
  const [row] = await db.select().from(cycles).where(ownCycle(userId, id));
  if (!row) return null;
  const schedule = await db
    .select()
    .from(scheduledWorkouts)
    .where(and(eq(scheduledWorkouts.userId, userId), eq(scheduledWorkouts.cycleId, id)))
    .orderBy(asc(scheduledWorkouts.scheduledOn));
  return { ...cyclePayload(row), schedule: schedule.map(schedulePayload) };
}

export async function startCycle(userId: number, input: z.infer<typeof cycleInput>) {
  return withDbLock(`strength:${userId}`, async () => {
    const [active] = await db
      .select({ id: cycles.id })
      .from(cycles)
      .where(and(eq(cycles.userId, userId), eq(cycles.status, "active")))
      .limit(1);
    if (active) throw new StrengthError("strength.activeCycle");
    const plan = await getPlan(userId, input.plan_id);
    if (!plan || plan.is_archived || plan.days.some(({ weekday }) => weekday === null)) {
      throw new StrengthError("strength.scheduleNeedsWeekdays", 422);
    }
    const start = isoMonday(input.start_date);
    const schedule = Array.from({ length: input.weeks }, (_, index) =>
      plan.days.map((day) => ({
        userId,
        planDayId: day.id,
        name: day.name,
        scheduledOn: addDays(start, index * 7 + (day.weekday ?? 1) - 1),
        status: "planned",
        weekNumber: index + 1,
      })),
    ).flat();
    const id = await transaction(function* () {
      const cycleId = (yield insertId(cycles.id, (tx) =>
        tx.insert(cycles).values({
          userId,
          planId: plan.id,
          name: input.name,
          startDate: start,
          weeks: input.weeks,
          status: "active",
        }),
      )) as number;
      yield write((tx) =>
        tx.insert(scheduledWorkouts).values(schedule.map((day) => ({ ...day, cycleId }))),
      );
      return cycleId;
    });
    return getCycle(userId, id);
  });
}

export async function finishCycle(userId: number, id: number, status: "completed" | "abandoned") {
  return withDbLock(`strength:${userId}`, async () => {
    const row = await updateReturning(
      cycles,
      cycles.id,
      id,
      {
        status,
        completedAt: status === "completed" ? utcTimestamp() : null,
        updatedAt: utcTimestamp(),
      },
      and(eq(cycles.userId, userId), eq(cycles.status, "active")),
    );
    return row ? cyclePayload(row) : null;
  });
}

export async function removeCycle(userId: number, id: number) {
  return withDbLock(`strength:${userId}`, async () => {
    const [linked] = await db
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .innerJoin(scheduledWorkouts, eq(workoutSessions.scheduledWorkoutId, scheduledWorkouts.id))
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(scheduledWorkouts.userId, userId),
          eq(scheduledWorkouts.cycleId, id),
        ),
      )
      .limit(1);
    if (linked) throw new StrengthError("strength.cycleHasSessions");
    return Boolean(await deleteReturning(cycles, cycles.id, id, eq(cycles.userId, userId)));
  });
}

export async function getCalendar(userId: number, from: string, to: string, today: string) {
  const [scheduled, sessions] = await Promise.all([
    db
      .select()
      .from(scheduledWorkouts)
      .where(
        and(
          eq(scheduledWorkouts.userId, userId),
          gte(scheduledWorkouts.scheduledOn, from),
          lte(scheduledWorkouts.scheduledOn, to),
        ),
      )
      .orderBy(asc(scheduledWorkouts.scheduledOn), asc(scheduledWorkouts.id)),
    db
      .select()
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          gte(workoutSessions.performedOn, from),
          lte(workoutSessions.performedOn, to),
        ),
      )
      .orderBy(asc(workoutSessions.performedOn), asc(workoutSessions.id)),
  ]);
  return {
    from,
    to,
    today,
    scheduled: scheduled.map((row) => ({
      ...schedulePayload(row),
      overdue: row.status === "planned" && row.scheduledOn < today,
    })),
    sessions: sessions.map((row) => ({
      id: row.id,
      name: row.name,
      performed_on: row.performedOn,
      scheduled_workout_id: row.scheduledWorkoutId,
    })),
  };
}

export async function getSchedule(userId: number, id: number, today: string) {
  const [[row], [active]] = await Promise.all([
    db
      .select()
      .from(scheduledWorkouts)
      .where(and(eq(scheduledWorkouts.userId, userId), eq(scheduledWorkouts.id, id))),
    db
      .select({ id: cycles.id })
      .from(cycles)
      .where(and(eq(cycles.userId, userId), eq(cycles.status, "active")))
      .limit(1),
  ]);
  if (!row) return null;
  const plan =
    row.planDayId === null
      ? []
      : await db
          .select()
          .from(planExercises)
          .where(eq(planExercises.planDayId, row.planDayId))
          .orderBy(asc(planExercises.position));
  const exercises = await Promise.all(
    plan.map(async (exercise) => {
      const input = planExercisePayload(exercise);
      const results = await getExerciseHistory(userId, exercise.exerciseId, {
        cycle: active?.id,
        from: active ? undefined : addDays(today, -30),
        to: today,
        limit: 1,
      });
      const previous = results[0]?.sets ?? [];
      return { ...input, previous, suggestion: strengthSuggestion(input, previous) };
    }),
  );
  return { ...schedulePayload(row), exercises };
}

export async function editSchedule(
  userId: number,
  id: number,
  input: z.infer<typeof scheduleInput>,
) {
  return withDbLock(`strength:${userId}`, async () => {
    const [row] = await db
      .select()
      .from(scheduledWorkouts)
      .where(and(eq(scheduledWorkouts.userId, userId), eq(scheduledWorkouts.id, id)));
    if (!row) return null;
    if (row.status === "completed") throw new StrengthError("strength.sessionAlreadySaved");
    const next = await updateReturning(
      scheduledWorkouts,
      scheduledWorkouts.id,
      id,
      {
        status: input.status,
        scheduledOn: input.scheduled_on,
        updatedAt: utcTimestamp(),
        originalOn:
          input.scheduled_on && input.scheduled_on !== row.scheduledOn
            ? (row.originalOn ?? row.scheduledOn)
            : undefined,
      },
      eq(scheduledWorkouts.userId, userId),
    );
    return schedulePayload(next ?? row);
  });
}
