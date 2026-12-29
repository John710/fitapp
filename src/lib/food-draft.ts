import type { TargetValues } from "./nutrition-targets";

export interface FoodDraft extends TargetValues {
  name: string;
  quantity_g: number | null;
}
