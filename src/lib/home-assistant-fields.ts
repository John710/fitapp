export const dailyHaFields = [
  "steps",
  "active_kcal",
  "total_kcal",
  "resting_hr",
  "stress_avg",
  "spo2_avg",
] as const;
export const haFields = [...dailyHaFields, "sleep_duration", "sleep_end"] as const;

export type HaField = (typeof haFields)[number];
export type HaSensors = Partial<Record<HaField, string>>;
export type HaSensorOption = {
  id: string;
  name: string | null;
  kind:
    | "dailySteps"
    | "stepsSinceRestart"
    | "dailyActiveCalories"
    | "lastActiveCalories"
    | "dailyTotalCalories"
    | "restingHeartRate"
    | "heartRate"
    | "dailyStress"
    | "oxygenSaturation"
    | "sleepDuration"
    | "sleepEnd"
    | null;
  available: boolean;
};
export type HaSensorOptions = Partial<Record<HaField, HaSensorOption[]>>;
