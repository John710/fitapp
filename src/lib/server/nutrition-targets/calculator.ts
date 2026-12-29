import type { HealthProfileData } from "@/lib/health-profile";
import { macroPresets, type TargetPreview } from "@/lib/nutrition-targets";
import type { CalculationInput } from "./schemas";

const activityFactors = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

function ageOn(birthDate: string, today: string) {
  const yearDifference = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return yearDifference - Number(today.slice(5) < birthDate.slice(5));
}

export function calculateNutritionTarget(
  profile: HealthProfileData,
  today: string,
  input: CalculationInput,
  latestWeight: number | null,
) {
  const { sex, birth_date, height_cm, activity_level } = profile;
  const weight = input.weight_kg ?? latestWeight;

  if (sex === "unspecified" || birth_date === null || height_cm === null)
    return { error: "nutritionTargets.profileRequired" as const };
  const age = ageOn(birth_date, today);
  if (age < 20 || age > 78) return { error: "nutritionTargets.ageUnsupported" as const };
  if (weight === null) return { error: "nutritionTargets.weightRequired" as const };
  if (input.direction === "lose" && weight / (height_cm / 100) ** 2 < 18.5)
    return { error: "nutritionTargets.lossUnavailable" as const };

  const bmr = 10 * weight + 6.25 * height_cm - 5 * age + (sex === "male" ? 5 : -161);
  const adjustment = ((input.rate_kg_per_week ?? 0) * 7700) / 7;
  const calories =
    bmr * activityFactors[activity_level] + (input.direction === "lose" ? -adjustment : adjustment);
  const floor = sex === "male" ? 1500 : 1200;
  const kcal = Math.round(Math.max(calories, floor) / 10) * 10;
  const shares = input.preset === "custom" ? input.shares : macroPresets[input.preset];
  if (!shares) return { error: "errors.invalid_request" as const };
  const preview: TargetPreview = {
    values: {
      kcal,
      protein_g: Math.round((kcal * shares.protein) / 400),
      carbs_g: Math.round((kcal * shares.carbs) / 400),
      fat_g: Math.round((kcal * shares.fat) / 900),
    },
    floor_applied: calories < floor,
  };
  return {
    preview,
    snapshot: {
      formula: "mifflin-st-jeor-v1",
      sex,
      age_years: age,
      height_cm,
      weight_kg: weight,
      activity_level,
      direction: input.direction,
      rate_kg_per_week: input.rate_kg_per_week ?? null,
      preset: input.preset,
      shares,
      floor_applied: preview.floor_applied,
    },
  };
}
