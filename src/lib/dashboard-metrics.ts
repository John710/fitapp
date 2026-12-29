import { measurementSites } from "@/lib/wellbeing";

const healthLabel = (metric: string) => `healthImport.fields.${metric}`;
const reportLabel = (metric: string) => `reports.metrics.${metric}`;
const wellbeingLabel = (metric: string) => `wellbeing.${metric}`;

export const dashboardGroups = {
  activity: {
    steps: healthLabel("steps"),
    activeKcal: healthLabel("active_kcal"),
    totalKcal: healthLabel("total_kcal"),
    activityMinutes: reportLabel("activityMinutes"),
    workouts: reportLabel("workouts"),
    cardioSessions: "dashboardTrends.metrics.cardioSessions",
    cardioDistance: "dashboardTrends.metrics.cardioDistance",
    cardioPulse: "dashboardTrends.metrics.cardioPulse",
    cardioCalories: "dashboardTrends.metrics.cardioCalories",
    volume: reportLabel("volume"),
  },
  recovery: {
    sleep: reportLabel("sleep"),
    sleepQuality: wellbeingLabel("quality"),
    restingHeartRate: healthLabel("resting_hr"),
    spo2: healthLabel("spo2_avg"),
    stress: healthLabel("stress_avg"),
    mood: wellbeingLabel("mood"),
    energy: wellbeingLabel("energy"),
    recovery: wellbeingLabel("recovery"),
    pain: wellbeingLabel("pain"),
  },
  nutrition: {
    kcal: reportLabel("kcal"),
    protein: reportLabel("protein"),
    fat: reportLabel("fat"),
    carbs: reportLabel("carbs"),
    water: reportLabel("water"),
    habits: reportLabel("habits"),
    supplements: wellbeingLabel("supplements"),
  },
  body: {
    weight: reportLabel("weight"),
    bodyFat: wellbeingLabel("bodyFat"),
    muscle: wellbeingLabel("muscle"),
    ...Object.fromEntries(measurementSites.map((site) => [site, `wellbeing.sites.${site}`])),
  },
};

export type DashboardDay = { date: string; values: Record<string, number | null> };
