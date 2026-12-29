export const profileSexes = ["unspecified", "female", "male"] as const;
export const profileActivityLevels = [
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
] as const;
export const earliestBirthDate = "1000-01-01";

export interface HealthProfileInput {
  sex: (typeof profileSexes)[number];
  birth_date: string | null;
  height_cm: number | null;
  activity_level: (typeof profileActivityLevels)[number];
  timezone: string;
}

export interface HealthProfileData extends HealthProfileInput {
  onboarding_completed_at: string | null;
}
