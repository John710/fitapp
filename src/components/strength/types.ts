import type { ExerciseEquipmentDetail } from "@/data/exercise-metadata";
import type { PlanExercise, StrengthSet } from "@/lib/strength";

export interface ExerciseView {
  id: number;
  name: string;
  instructions: string | null;
  muscle_group: string;
  equipment: string;
  secondary_muscles: string[];
  equipment_details: ExerciseEquipmentDetail[];
  movement_patterns: string[];
  movekit_slug: string | null;
  custom: boolean;
  is_archived: boolean;
}

export interface PlanView {
  id: number;
  name: string;
  description: string | null;
  is_archived: boolean;
  active_cycle?: number | null;
  days?: Array<{ id: number; name: string; weekday: number | null; exercises: PlanExercise[] }>;
}

export interface CycleView {
  id: number;
  plan_id: number;
  name: string;
  start_date: string;
  weeks: number;
  status: string;
}

export interface ScheduledView {
  id: number;
  name: string;
  scheduled_on: string;
  status: string;
  overdue: boolean;
}

export interface ScheduledDetail extends ScheduledView {
  exercises: Array<
    PlanExercise & { suggestion: { sets: number; reps: number; weight_kg: number | null } }
  >;
}

export interface WorkoutView {
  id: number;
  name: string;
  performed_on: string;
  duration_min: number | null;
  note: string | null;
  scheduled_workout_id: number | null;
  volume?: number;
  personal_record?: boolean;
}

export interface WorkoutDetail extends WorkoutView {
  exercises: Array<{ exercise_id: number; note: string | null; sets: StrengthSet[] }>;
}
