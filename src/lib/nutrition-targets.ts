export const goalDirections = ["maintain", "lose", "gain"] as const;
export const macroPresets = {
  balanced: { protein: 25, carbs: 45, fat: 30 },
  higher_protein: { protein: 30, carbs: 40, fat: 30 },
  lower_carb: { protein: 30, carbs: 25, fat: 45 },
};
export const macroPresetsList = ["balanced", "higher_protein", "lower_carb", "custom"] as const;

export interface TargetValues {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface NutritionTarget extends TargetValues {
  effective_from: string;
  fiber_g: number | null;
  source: "manual" | "calculated";
}

export interface NutritionTargetHistory {
  today: string;
  current: NutritionTarget | null;
  history: NutritionTarget[];
  latest_weight_kg: number | null;
}

export interface TargetPreview {
  values: TargetValues;
  floor_applied: boolean;
}

export const maxTargetAmount = 9_999_999.9;
