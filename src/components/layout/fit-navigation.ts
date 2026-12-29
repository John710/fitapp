import { Dumbbell, HeartPulse, House, Utensils } from "lucide-react";

export const fitNavigation = [
  { href: "/", key: "nav.today", icon: House, areas: [] },
  {
    href: "/diary",
    key: "experience.food",
    icon: Utensils,
    areas: ["/diary", "/products", "/recipes", "/settings/targets"],
  },
  {
    href: "/workouts",
    key: "experience.training",
    icon: Dumbbell,
    areas: ["/workouts", "/cardio"],
  },
  {
    href: "/health-overview",
    key: "experience.health",
    icon: HeartPulse,
    areas: [
      "/health-overview",
      "/weight",
      "/body",
      "/wellbeing",
      "/habits",
      "/goals",
      "/reports",
      "/family",
      "/settings/profile",
    ],
  },
] as const;
