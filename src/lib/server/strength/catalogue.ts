import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import type { z } from "zod";
import { type ExerciseMetadata, exerciseMetadata } from "@/data/exercise-metadata";
import { exerciseTechnique } from "@/data/exercise-technique";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { utcTimestamp } from "@/lib/dates";
import { StrengthError } from "./errors";
import type { customExerciseInput } from "./schemas";

const { exercises } = schema;
const visibleTo = (userId: number) => or(isNull(exercises.userId), eq(exercises.userId, userId));
const noMetadata: ExerciseMetadata = [null, [], [], [], []];

export function exerciseMuscles(
  row: Pick<typeof exercises.$inferSelect, "muscleGroup" | "secondaryMuscles" | "userId" | "slug">,
) {
  const catalogueMuscles = row.userId === null && row.slug ? exerciseMetadata[row.slug]?.[2] : [];
  const storedMuscles = JSON.parse(row.secondaryMuscles ?? "[]") as string[];
  return {
    muscle_group: row.muscleGroup,
    secondary_muscles: [...new Set([...storedMuscles, ...(catalogueMuscles ?? [])])].filter(
      (muscle) => muscle !== row.muscleGroup,
    ),
  };
}

export function exercisePayload(row: typeof exercises.$inferSelect, locale: string) {
  const slug = row.userId === null ? row.slug : null;
  const [sourceSlug, aliases, , equipmentDetails, movementPatterns] =
    (slug && exerciseMetadata[slug]) || noMetadata;
  const technique = slug ? exerciseTechnique[slug] : undefined;
  return {
    id: row.id,
    slug: row.slug,
    custom: row.userId !== null,
    name: locale === "ru" ? (row.nameRu ?? row.nameEn) : row.nameEn,
    instructions:
      locale === "ru"
        ? (technique?.ru ?? row.instructionsRu ?? row.instructionsEn)
        : (technique?.en ?? row.instructionsEn),
    ...exerciseMuscles(row),
    equipment: row.equipment,
    is_archived: row.isArchived,
    aliases,
    equipment_details: equipmentDetails,
    movement_patterns: movementPatterns,
    movekit_slug: sourceSlug,
  };
}

export async function listExercises(
  userId: number,
  locale: string,
  filters: { q?: string; group?: string; equipment?: string; includeArchived?: boolean } = {},
) {
  const search = filters.q?.toLocaleLowerCase(locale);
  const rows = await db
    .select()
    .from(exercises)
    .where(
      and(
        visibleTo(userId),
        filters.includeArchived ? undefined : eq(exercises.isArchived, false),
        filters.equipment ? eq(exercises.equipment, filters.equipment) : undefined,
      ),
    )
    .orderBy(asc(exercises.id));
  return rows
    .flatMap((row) => {
      const exercise = exercisePayload(row, locale);
      if (
        filters.group &&
        exercise.muscle_group !== filters.group &&
        !exercise.secondary_muscles.includes(filters.group)
      )
        return [];
      if (
        search &&
        ![row.nameEn, row.nameRu, ...exercise.aliases].some((name) =>
          name?.toLocaleLowerCase(locale).includes(search),
        )
      )
        return [];
      return [exercise];
    })
    .sort((first, second) => first.name.localeCompare(second.name, locale));
}

export async function getExercise(userId: number, id: number, locale: string) {
  const [row] = await db
    .select()
    .from(exercises)
    .where(and(visibleTo(userId), eq(exercises.id, id)));
  return row ? exercisePayload(row, locale) : null;
}

export async function ensureExercises(userId: number, ids: number[], includeArchived = false) {
  const unique = [...new Set(ids)];
  const rows = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        visibleTo(userId),
        inArray(exercises.id, unique),
        includeArchived ? undefined : eq(exercises.isArchived, false),
      ),
    );
  if (rows.length !== unique.length) throw new StrengthError("strength.exerciseMissing", 422);
}

export async function saveExercise(
  userId: number,
  locale: string,
  input: Partial<z.infer<typeof customExerciseInput>>,
  id?: number,
) {
  const set = {
    nameEn: input.name,
    instructionsEn: input.instructions,
    muscleGroup: input.muscle_group,
    secondaryMuscles: input.secondary_muscles ? JSON.stringify(input.secondary_muscles) : undefined,
    equipment: input.equipment,
    isArchived: input.is_archived,
    updatedAt: utcTimestamp(),
  };
  if (id !== undefined) {
    const row = await updateReturning(
      exercises,
      exercises.id,
      id,
      set,
      eq(exercises.userId, userId),
    );
    if (!row) {
      const current = await getExercise(userId, id, locale);
      return current?.custom ? current : null;
    }
    return exercisePayload(row, locale);
  }
  if (!input.name || !input.muscle_group || !input.equipment) return null;
  return exercisePayload(
    await insertReturning(
      exercises,
      {
        ...set,
        userId,
        nameEn: input.name,
        muscleGroup: input.muscle_group,
        equipment: input.equipment,
      },
      exercises.id,
    ),
    locale,
  );
}

export async function removeExercise(userId: number, id: number) {
  return Boolean(await deleteReturning(exercises, exercises.id, id, eq(exercises.userId, userId)));
}
