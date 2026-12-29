import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import { deleteReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { insertId, transaction, write } from "@/db/transactions";
import { utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import type { PlanExercise } from "@/lib/strength";
import { ensureExercises } from "./catalogue";
import { StrengthError } from "./errors";
import type { planInput } from "./schemas";

type PlanInput = z.infer<typeof planInput>;
const { workoutPlans, planDays, planExercises, cycles, exercises } = schema;

export function planExercisePayload(row: typeof planExercises.$inferSelect): PlanExercise {
  return {
    exercise_id: row.exerciseId,
    target_sets: row.targetSets,
    target_reps_min: row.targetRepsMin,
    target_reps_max: row.targetRepsMax,
    target_weight_kg: row.targetWeightKg === null ? null : Number(row.targetWeightKg),
    increment_kg: Number(row.incrementKg),
    rest_seconds: row.restSeconds,
    progression: row.progression as PlanExercise["progression"],
  };
}

async function findPlan(userId: number, id: number) {
  const [row] = await db
    .select()
    .from(workoutPlans)
    .where(and(eq(workoutPlans.userId, userId), eq(workoutPlans.id, id)));
  return row;
}

export async function getPlan(userId: number, id: number) {
  const plan = await findPlan(userId, id);
  if (!plan) return null;
  const days = await db
    .select()
    .from(planDays)
    .where(eq(planDays.planId, id))
    .orderBy(asc(planDays.position));
  const items = days.length
    ? await db
        .select()
        .from(planExercises)
        .where(
          inArray(
            planExercises.planDayId,
            days.map(({ id }) => id),
          ),
        )
        .orderBy(asc(planExercises.position))
    : [];
  const grouped = Map.groupBy(items, (item) => item.planDayId);
  const [active] = await db
    .select({ id: cycles.id })
    .from(cycles)
    .where(and(eq(cycles.userId, userId), eq(cycles.planId, id), eq(cycles.status, "active")))
    .limit(1);
  return {
    id: plan.id,
    name: plan.name,
    description: plan.description,
    is_archived: plan.isArchived,
    active_cycle: active?.id ?? null,
    days: days.map((day) => ({
      id: day.id,
      name: day.name,
      weekday: day.weekday,
      exercises: (grouped.get(day.id) ?? []).map(planExercisePayload),
    })),
  };
}

export async function listPlans(userId: number, archived = false) {
  const rows = await db
    .select()
    .from(workoutPlans)
    .where(and(eq(workoutPlans.userId, userId), eq(workoutPlans.isArchived, archived)))
    .orderBy(desc(workoutPlans.id))
    .limit(200);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    is_archived: row.isArchived,
  }));
}

export async function savePlan(userId: number, input: PlanInput, oldId?: number) {
  return withDbLock(`strength:${userId}`, async () => {
    const previous = oldId === undefined ? null : await getPlan(userId, oldId);
    if (oldId !== undefined && !previous) return null;
    if (previous?.active_cycle) throw new StrengthError("strength.planInCycle");
    const daySlots = input.days.flatMap(({ weekday }) => (weekday === null ? [] : [weekday]));
    if (new Set(daySlots).size !== daySlots.length)
      throw new StrengthError("strength.duplicateWeekday", 422);
    await ensureExercises(
      userId,
      input.days.flatMap(({ exercises }) => exercises.map(({ exercise_id }) => exercise_id)),
    );
    const values = {
      name: input.name,
      description: input.description ?? null,
      updatedAt: utcTimestamp(),
    };
    const id = await transaction(function* () {
      let planId: number;
      if (oldId === undefined)
        planId = (yield insertId(workoutPlans.id, (tx) =>
          tx.insert(workoutPlans).values({ ...values, userId }),
        )) as number;
      else {
        planId = oldId;
        yield write((tx) =>
          tx
            .update(workoutPlans)
            .set(values)
            .where(and(eq(workoutPlans.id, oldId), eq(workoutPlans.userId, userId))),
        );
        yield write((tx) => tx.delete(planDays).where(eq(planDays.planId, oldId)));
      }
      for (const [position, day] of input.days.entries()) {
        const dayId = (yield insertId(planDays.id, (tx) =>
          tx.insert(planDays).values({
            planId,
            position,
            name: day.name,
            weekday: day.weekday,
          }),
        )) as number;
        const items = day.exercises.map((exercise, index) => ({
          planDayId: dayId,
          position: index,
          exerciseId: exercise.exercise_id,
          targetSets: exercise.target_sets,
          targetRepsMin: exercise.target_reps_min,
          targetRepsMax: exercise.target_reps_max,
          targetWeightKg: exercise.target_weight_kg?.toFixed(2) ?? null,
          incrementKg: exercise.increment_kg.toFixed(2),
          restSeconds: exercise.rest_seconds ?? null,
          progression: exercise.progression,
        }));
        yield write((tx) => tx.insert(planExercises).values(items));
      }
      return planId;
    });
    return getPlan(userId, id);
  });
}

export async function editPlan(
  userId: number,
  id: number,
  input: { name?: string; description?: string | null; is_archived?: boolean },
) {
  await db
    .update(workoutPlans)
    .set({
      name: input.name,
      description: input.description,
      isArchived: input.is_archived,
      updatedAt: utcTimestamp(),
    })
    .where(and(eq(workoutPlans.userId, userId), eq(workoutPlans.id, id)));
  return getPlan(userId, id);
}

export async function removePlan(userId: number, id: number) {
  return withDbLock(`strength:${userId}`, async () =>
    Boolean(
      await deleteReturning(workoutPlans, workoutPlans.id, id, eq(workoutPlans.userId, userId)),
    ),
  );
}

const templates = {
  "five-by-five": {
    name: { en: "5×5", ru: "5×5" },
    sets: 5,
    reps: [5, 5],
    days: [
      {
        day: 1,
        title: { en: "Session A", ru: "Тренировка A" },
        slugs: ["barbell-back-squat", "barbell-bench-press", "barbell-row"],
      },
      {
        day: 3,
        title: { en: "Session B", ru: "Тренировка B" },
        slugs: ["front-squat", "standing-overhead-press", "conventional-deadlift"],
      },
      {
        day: 5,
        title: { en: "Session A", ru: "Тренировка A" },
        slugs: ["barbell-back-squat", "barbell-bench-press", "barbell-row"],
      },
    ],
  },
  "upper-lower": {
    name: { en: "Upper / Lower", ru: "Верх / Низ" },
    sets: 3,
    reps: [8, 12],
    days: [
      {
        day: 1,
        title: { en: "Upper", ru: "Верх" },
        slugs: ["dumbbell-bench-press", "lat-pulldown", "seated-dumbbell-press", "hammer-curl"],
      },
      {
        day: 2,
        title: { en: "Lower", ru: "Низ" },
        slugs: ["barbell-back-squat", "dumbbell-romanian-deadlift", "seated-calf-raise"],
      },
      {
        day: 4,
        title: { en: "Upper", ru: "Верх" },
        slugs: ["incline-dumbbell-press", "seated-cable-row", "face-pull", "rope-pushdown"],
      },
      {
        day: 5,
        title: { en: "Lower", ru: "Низ" },
        slugs: ["leg-press", "lying-leg-curl", "glute-bridge"],
      },
    ],
  },
  "push-pull-legs": {
    name: { en: "Push / Pull / Legs", ru: "Жим / Тяга / Ноги" },
    sets: 3,
    reps: [8, 12],
    days: [
      {
        day: 1,
        title: { en: "Push", ru: "Жим" },
        slugs: ["barbell-bench-press", "standing-overhead-press", "rope-pushdown"],
      },
      {
        day: 3,
        title: { en: "Pull", ru: "Тяга" },
        slugs: ["barbell-row", "lat-pulldown", "hammer-curl"],
      },
      {
        day: 5,
        title: { en: "Legs", ru: "Ноги" },
        slugs: ["goblet-squat", "dumbbell-romanian-deadlift", "seated-calf-raise"],
      },
    ],
  },
};

async function applyTemplate(
  template: (typeof templates)[keyof typeof templates],
  locale: "en" | "ru",
): Promise<PlanInput> {
  const slugs = [...new Set(template.days.flatMap(({ slugs }) => slugs))];
  const rows = await db
    .select({ id: exercises.id, slug: exercises.slug })
    .from(exercises)
    .where(inArray(exercises.slug, slugs));
  const ids = new Map(rows.map(({ id, slug }) => [slug, id]));
  return {
    name: template.name[locale],
    days: template.days.map((day) => ({
      name: day.title[locale],
      weekday: day.day,
      exercises: day.slugs.map((slug) => {
        const id = ids.get(slug);
        if (!id) throw new Error("Missing built-in exercise for a plan template");
        return {
          exercise_id: id,
          target_sets: template.sets,
          target_reps_min: template.reps[0],
          target_reps_max: template.reps[1],
          target_weight_kg: null,
          increment_kg: 2.5,
          progression: template.sets === 5 ? "linear" : "double",
        };
      }),
    })),
  };
}

export async function listTemplates(locale: "en" | "ru") {
  return Promise.all(
    Object.entries(templates).map(async ([key, value]) => ({
      key,
      ...(await applyTemplate(value, locale)),
    })),
  );
}

export async function copyTemplate(userId: number, key: string, locale: "en" | "ru") {
  if (!Object.hasOwn(templates, key)) return null;
  return savePlan(userId, await applyTemplate(templates[key as keyof typeof templates], locale));
}
