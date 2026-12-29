export const measurementSites = [
  "neck",
  "chest",
  "waist",
  "hips",
  "arm_left",
  "arm_right",
  "thigh_left",
  "thigh_right",
] as const;
export const photoPoses = ["front", "side", "back"] as const;
export const habitIcons = ["check", "activity", "book", "drop", "moon", "sun"] as const;
export type MeasurementSite = (typeof measurementSites)[number];
export type PhotoPose = (typeof photoPoses)[number];
