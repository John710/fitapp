import { eq, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { db, dialect, schema } from "@/db/index";
import { userProfiles as mysqlUserProfiles } from "@/db/schema-mysql/profile";
import { utcTimestamp } from "@/lib/dates";
import type { HealthProfileData, HealthProfileInput } from "@/lib/health-profile";

const { userProfiles } = schema;

export async function getHealthProfile(userId: number): Promise<HealthProfileData> {
  const [row] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  return {
    sex: (row?.sex ?? "unspecified") as HealthProfileInput["sex"],
    birth_date: row?.birthDate ?? null,
    height_cm: row?.heightCm == null ? null : Number(row.heightCm),
    activity_level: (row?.activityLevel ?? "moderate") as HealthProfileInput["activity_level"],
    timezone: row?.timezone ?? "UTC",
    onboarding_completed_at: row?.onboardingCompletedAt ?? null,
  };
}

export async function saveHealthProfile(userId: number, input: HealthProfileInput) {
  const now = utcTimestamp();
  const fields = {
    sex: input.sex,
    birthDate: input.birth_date,
    heightCm: input.height_cm?.toFixed(1) ?? null,
    activityLevel: input.activity_level,
    timezone: input.timezone,
    updatedAt: now,
  };
  const values = { userId, ...fields, onboardingCompletedAt: now };
  const set = {
    ...fields,
    onboardingCompletedAt: sql`coalesce(${userProfiles.onboardingCompletedAt}, ${now})`,
  };

  if (dialect === "mysql") {
    const mysql = db as unknown as MySql2Database;
    await mysql.insert(mysqlUserProfiles).values(values).onDuplicateKeyUpdate({ set });
  } else {
    await db
      .insert(userProfiles)
      .values(values)
      .onConflictDoUpdate({ target: userProfiles.userId, set });
  }
  return getHealthProfile(userId);
}
