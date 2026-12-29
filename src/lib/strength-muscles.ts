import { muscleGroups } from "@/data/exercises";

type MuscleExercise = {
  id: number;
  name: string;
  sets: number;
  muscle_group: string;
  secondary_muscles: string[];
};

export type WorkoutMuscleWeek = {
  week: string;
  sessions: Array<{
    id: number;
    name: string;
    date: string;
    exercises: MuscleExercise[];
  }>;
};

type MuscleUse = {
  primary: number;
  secondary: number;
};

type MuscleExerciseUse = MuscleUse & Pick<MuscleExercise, "id" | "name">;

export type MuscleActivity = MuscleUse & {
  exercises: Map<number, MuscleExerciseUse>;
};

export function summarizeMuscleWeek(sessions: WorkoutMuscleWeek["sessions"]) {
  const activity = new Map<string, MuscleActivity>(
    muscleGroups.map((group) => [group, { primary: 0, secondary: 0, exercises: new Map() }]),
  );

  for (const { exercises } of sessions) {
    for (const exercise of exercises) {
      for (const group of new Set([exercise.muscle_group, ...exercise.secondary_muscles])) {
        const muscle = activity.get(group);
        if (!muscle) continue;

        const role = group === exercise.muscle_group ? "primary" : "secondary";
        const item = muscle.exercises.get(exercise.id) ?? {
          id: exercise.id,
          name: exercise.name,
          primary: 0,
          secondary: 0,
        };
        muscle[role] += exercise.sets;
        item[role] += exercise.sets;
        muscle.exercises.set(exercise.id, item);
      }
    }
  }
  return activity;
}
