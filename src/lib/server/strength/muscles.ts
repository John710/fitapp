import { and, count, desc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/db/index";
import type { WorkoutMuscleWeek } from "@/lib/strength-muscles";
import { exerciseMuscles } from "./catalogue";

const { exercises, sessionExercises, sessionSets, workoutSessions } = schema;

export async function getWorkoutMuscleWeek(
  userId: number,
  locale: string,
  week: string,
  end: string,
): Promise<WorkoutMuscleWeek> {
  const rows = await db
    .select({
      sessionId: workoutSessions.id,
      sessionName: workoutSessions.name,
      date: workoutSessions.performedOn,
      id: exercises.id,
      userId: exercises.userId,
      slug: exercises.slug,
      nameEn: exercises.nameEn,
      nameRu: exercises.nameRu,
      muscleGroup: exercises.muscleGroup,
      secondaryMuscles: exercises.secondaryMuscles,
      sets: count(sessionSets.id),
    })
    .from(workoutSessions)
    .innerJoin(sessionExercises, eq(sessionExercises.sessionId, workoutSessions.id))
    .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(
      and(
        eq(workoutSessions.userId, userId),
        gte(workoutSessions.performedOn, week),
        lte(workoutSessions.performedOn, end),
        or(isNull(exercises.userId), eq(exercises.userId, userId)),
      ),
    )
    .groupBy(
      workoutSessions.id,
      workoutSessions.name,
      workoutSessions.performedOn,
      exercises.id,
      exercises.userId,
      exercises.slug,
      exercises.nameEn,
      exercises.nameRu,
      exercises.muscleGroup,
      exercises.secondaryMuscles,
    )
    .orderBy(desc(workoutSessions.performedOn), desc(workoutSessions.id));

  return {
    week,
    sessions: Array.from(
      Map.groupBy(rows, (row) => row.sessionId),
      ([id, entries]) => ({
        id,
        name: entries[0].sessionName,
        date: entries[0].date,
        exercises: entries.map((row) => ({
          id: row.id,
          name: locale === "ru" ? (row.nameRu ?? row.nameEn) : row.nameEn,
          sets: row.sets,
          ...exerciseMuscles(row),
        })),
      }),
    ),
  };
}
