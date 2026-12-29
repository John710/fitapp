import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import type { z } from "zod";
import { db, schema } from "@/db/index";
import { insertId, rows, transaction, write } from "@/db/transactions";
import { utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import { type StrengthSet, strengthMetrics } from "@/lib/strength";
import { ensureExercises } from "./catalogue";
import { StrengthError } from "./errors";
import type { workoutInput } from "./schemas";

type WorkoutInput = z.infer<typeof workoutInput>;
const { workoutSessions, sessionExercises, sessionSets, scheduledWorkouts, personalRecords } =
  schema;

function sessionPayload(row: typeof workoutSessions.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    performed_on: row.performedOn,
    duration_min: row.durationMin,
    note: row.note,
    scheduled_workout_id: row.scheduledWorkoutId,
  };
}

function readSet(row: { weightKg: string | null; reps: number }): StrengthSet {
  return { weight_kg: row.weightKg === null ? null : Number(row.weightKg), reps: row.reps };
}

function ownSession(userId: number, id: number) {
  return and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, id));
}

async function findSession(userId: number, id: number) {
  const [row] = await db.select().from(workoutSessions).where(ownSession(userId, id));
  return row;
}

export async function getWorkout(userId: number, id: number) {
  const session = await findSession(userId, id);
  if (!session) return null;
  const items = await db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, id))
    .orderBy(asc(sessionExercises.position));
  const sets = items.length
    ? await db
        .select()
        .from(sessionSets)
        .where(
          inArray(
            sessionSets.sessionExerciseId,
            items.map(({ id }) => id),
          ),
        )
        .orderBy(asc(sessionSets.setIndex))
    : [];
  const grouped = Map.groupBy(sets, (row) => row.sessionExerciseId);
  return {
    ...sessionPayload(session),
    exercises: items.map((item) => ({
      exercise_id: item.exerciseId,
      note: item.note,
      sets: (grouped.get(item.id) ?? []).map(readSet),
    })),
  };
}

export async function listWorkouts(userId: number, from?: string, to?: string) {
  const sessions = await db
    .select()
    .from(workoutSessions)
    .where(
      and(
        eq(workoutSessions.userId, userId),
        from ? gte(workoutSessions.performedOn, from) : undefined,
        to ? lte(workoutSessions.performedOn, to) : undefined,
      ),
    )
    .orderBy(desc(workoutSessions.performedOn), desc(workoutSessions.id))
    .limit(200);
  if (!sessions.length) return [];
  const ids = sessions.map(({ id }) => id);
  const [sets, records] = await Promise.all([
    db
      .select({
        id: sessionExercises.sessionId,
        weightKg: sessionSets.weightKg,
        reps: sessionSets.reps,
      })
      .from(sessionExercises)
      .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
      .where(inArray(sessionExercises.sessionId, ids)),
    db
      .select({ id: personalRecords.sessionId })
      .from(personalRecords)
      .where(and(eq(personalRecords.userId, userId), inArray(personalRecords.sessionId, ids))),
  ]);
  const grouped = Map.groupBy(sets, (row) => row.id);
  const recordsByDay = new Set(records.map(({ id }) => id));
  return sessions.map((session) => ({
    ...sessionPayload(session),
    volume: strengthMetrics((grouped.get(session.id) ?? []).map(readSet)).session_volume,
    personal_record: recordsByDay.has(session.id),
  }));
}

export async function getLatestWorkout(userId: number, to: string) {
  const [row] = await db
    .select({ name: workoutSessions.name, performed_on: workoutSessions.performedOn })
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), lte(workoutSessions.performedOn, to)))
    .orderBy(desc(workoutSessions.performedOn), desc(workoutSessions.id))
    .limit(1);
  return row ?? null;
}

type HistoryOptions = { from?: string; to?: string; cycle?: number; limit?: number };
export async function getExerciseHistory(
  userId: number,
  exerciseId: number,
  options: HistoryOptions = {},
) {
  const sets = await db
    .select({
      id: workoutSessions.id,
      date: workoutSessions.performedOn,
      name: workoutSessions.name,
      weightKg: sessionSets.weightKg,
      reps: sessionSets.reps,
    })
    .from(workoutSessions)
    .innerJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
    .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .leftJoin(scheduledWorkouts, eq(scheduledWorkouts.id, workoutSessions.scheduledWorkoutId))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        eq(sessionExercises.exerciseId, exerciseId),
        options.cycle ? eq(scheduledWorkouts.cycleId, options.cycle) : undefined,
        options.from ? gte(workoutSessions.performedOn, options.from) : undefined,
        options.to ? lte(workoutSessions.performedOn, options.to) : undefined,
      ),
    )
    .orderBy(
      desc(workoutSessions.performedOn),
      desc(workoutSessions.id),
      asc(sessionExercises.position),
      asc(sessionSets.setIndex),
    );
  return [...Map.groupBy(sets, (row) => row.id)].slice(0, options.limit).map(([id, entries]) => {
    const mapped = entries.map(readSet);
    return {
      session_id: id,
      date: entries[0].date,
      name: entries[0].name,
      sets: mapped,
      ...strengthMetrics(mapped),
    };
  });
}

export async function listPersonalRecords(userId: number, exerciseId: number) {
  const rows = await db
    .select()
    .from(personalRecords)
    .where(and(eq(personalRecords.userId, userId), eq(personalRecords.exerciseId, exerciseId)))
    .orderBy(desc(personalRecords.achievedOn), desc(personalRecords.id));
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    value: Number(row.value),
    achieved_on: row.achievedOn,
    session_id: row.sessionId,
    weight_kg: row.weightKg === null ? null : Number(row.weightKg),
    reps: row.reps,
  }));
}

type PerformedSet = {
  sessionId: number;
  date: string;
  exerciseId: number;
  weightKg: string | null;
  reps: number;
};
const recordKinds = ["max_weight", "e1rm", "session_volume"] as const;

function makeRecords(userId: number, data: PerformedSet[]) {
  const records: (typeof personalRecords.$inferInsert)[] = [];
  for (const [exerciseId, performed] of Map.groupBy(data, (row) => row.exerciseId)) {
    const current = { max_weight: 0, e1rm: 0, session_volume: 0 };
    for (const [sessionId, raw] of Map.groupBy(performed, (row) => row.sessionId)) {
      const sets = raw.map(readSet);
      const metrics = strengthMetrics(sets);
      for (const kind of recordKinds) {
        const value = metrics[kind];
        if (value <= current[kind]) continue;
        current[kind] = value;
        const source = sets.find(
          (set) => kind !== "session_volume" && strengthMetrics([set])[kind] === value,
        );
        records.push({
          userId,
          sessionId,
          exerciseId,
          kind,
          value: value.toFixed(2),
          achievedOn: raw[0].date,
          weightKg: source?.weight_kg?.toFixed(2) ?? null,
          reps: source?.reps ?? null,
        });
      }
    }
  }
  return records;
}

function* rebuildRecords(userId: number, exerciseIds: number[]) {
  if (!exerciseIds.length) return;
  const entries = (yield rows((tx) =>
    tx
      .select({
        sessionId: workoutSessions.id,
        date: workoutSessions.performedOn,
        exerciseId: sessionExercises.exerciseId,
        weightKg: sessionSets.weightKg,
        reps: sessionSets.reps,
      })
      .from(workoutSessions)
      .innerJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
      .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
      .where(
        and(eq(workoutSessions.userId, userId), inArray(sessionExercises.exerciseId, exerciseIds)),
      )
      .orderBy(
        asc(workoutSessions.performedOn),
        asc(workoutSessions.id),
        asc(sessionExercises.position),
        asc(sessionSets.setIndex),
      ),
  )) as PerformedSet[];
  const records = makeRecords(userId, entries);
  yield write((tx) =>
    tx
      .delete(personalRecords)
      .where(
        and(eq(personalRecords.userId, userId), inArray(personalRecords.exerciseId, exerciseIds)),
      ),
  );
  for (let offset = 0; offset < records.length; offset += 75) {
    const page = records.slice(offset, offset + 75);
    yield write((tx) => tx.insert(personalRecords).values(page));
  }
}

export async function saveWorkout(userId: number, input: WorkoutInput, id?: number) {
  return withDbLock(`strength:${userId}`, async () => {
    const previous = id === undefined ? null : await getWorkout(userId, id);
    if (id !== undefined && !previous) return null;
    await ensureExercises(
      userId,
      input.exercises.map(({ exercise_id }) => exercise_id),
      id !== undefined,
    );
    const oldSchedule = previous?.scheduled_workout_id ?? null;
    const scheduledWorkoutId =
      input.scheduled_workout_id === undefined ? oldSchedule : input.scheduled_workout_id;
    if (scheduledWorkoutId !== null) {
      const [scheduled] = await db
        .select()
        .from(scheduledWorkouts)
        .where(
          and(eq(scheduledWorkouts.userId, userId), eq(scheduledWorkouts.id, scheduledWorkoutId)),
        );
      if (!scheduled || (scheduledWorkoutId !== oldSchedule && scheduled.status !== "planned")) {
        throw new StrengthError("strength.sessionAlreadySaved");
      }
    }
    const values = {
      scheduledWorkoutId,
      name: input.name,
      performedOn: input.performed_on,
      durationMin: input.duration_min ?? null,
      note: input.note ?? null,
      updatedAt: utcTimestamp(),
    };
    const changed = [
      ...new Set(
        [...(previous?.exercises ?? []), ...input.exercises].map(({ exercise_id }) => exercise_id),
      ),
    ];
    const saved = await transaction(function* () {
      let sessionId: number;
      if (id === undefined)
        sessionId = (yield insertId(workoutSessions.id, (tx) =>
          tx.insert(workoutSessions).values({ ...values, userId }),
        )) as number;
      else {
        sessionId = id;
        yield write((tx) => tx.update(workoutSessions).set(values).where(ownSession(userId, id)));
        yield write((tx) => tx.delete(sessionExercises).where(eq(sessionExercises.sessionId, id)));
      }
      for (const [position, exercise] of input.exercises.entries()) {
        const sessionExerciseId = (yield insertId(sessionExercises.id, (tx) =>
          tx.insert(sessionExercises).values({
            sessionId,
            exerciseId: exercise.exercise_id,
            note: exercise.note ?? null,
            position,
          }),
        )) as number;
        const sets = exercise.sets.map((set, setIndex) => ({
          sessionExerciseId,
          setIndex,
          weightKg: set.weight_kg?.toFixed(2) ?? null,
          reps: set.reps,
        }));
        yield write((tx) => tx.insert(sessionSets).values(sets));
      }
      if (oldSchedule !== null && oldSchedule !== scheduledWorkoutId)
        yield write((tx) =>
          tx
            .update(scheduledWorkouts)
            .set({ status: "planned", updatedAt: utcTimestamp() })
            .where(
              and(eq(scheduledWorkouts.userId, userId), eq(scheduledWorkouts.id, oldSchedule)),
            ),
        );
      if (scheduledWorkoutId !== null)
        yield write((tx) =>
          tx
            .update(scheduledWorkouts)
            .set({ status: "completed", updatedAt: utcTimestamp() })
            .where(
              and(
                eq(scheduledWorkouts.userId, userId),
                eq(scheduledWorkouts.id, scheduledWorkoutId),
              ),
            ),
        );
      yield* rebuildRecords(userId, changed);
      return sessionId;
    });
    return getWorkout(userId, saved);
  });
}

export async function removeWorkout(userId: number, id: number) {
  return withDbLock(`strength:${userId}`, async () => {
    const previous = await getWorkout(userId, id);
    if (!previous) return false;
    const scheduledWorkoutId = previous.scheduled_workout_id;
    await transaction(function* () {
      yield write((tx) => tx.delete(workoutSessions).where(ownSession(userId, id)));
      if (scheduledWorkoutId !== null)
        yield write((tx) =>
          tx
            .update(scheduledWorkouts)
            .set({ status: "planned", updatedAt: utcTimestamp() })
            .where(
              and(
                eq(scheduledWorkouts.userId, userId),
                eq(scheduledWorkouts.id, scheduledWorkoutId),
              ),
            ),
        );
      yield* rebuildRecords(userId, [
        ...new Set(previous.exercises.map(({ exercise_id }) => exercise_id)),
      ]);
    });
    return true;
  });
}
