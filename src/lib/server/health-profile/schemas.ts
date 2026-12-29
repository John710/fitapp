import { z } from "zod";
import { dateInTimeZone, isDateOnly } from "@/lib/dates";
import { earliestBirthDate, profileActivityLevels, profileSexes } from "@/lib/health-profile";

export const healthProfileInput = z
  .strictObject({
    sex: z.enum(profileSexes),
    birth_date: z
      .string()
      .refine((value) => isDateOnly(value) && value >= earliestBirthDate)
      .nullable(),
    height_cm: z.number().min(80).max(250).multipleOf(0.1).nullable(),
    activity_level: z.enum(profileActivityLevels),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((zone) => {
        if (/^[+-]/.test(zone)) return false;
        try {
          new Intl.DateTimeFormat("en", { timeZone: zone });
          return true;
        } catch {
          return false;
        }
      }),
  })
  .refine(
    ({ birth_date, timezone }) => birth_date === null || birth_date <= dateInTimeZone(timezone),
  );
