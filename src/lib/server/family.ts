import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { insertId, transaction, write } from "@/db/transactions";
import { upsert } from "@/db/upsert";
import { diffDays, utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import { familyMetrics, shareFields } from "@/lib/family";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { reportDays } from "@/lib/server/reports";
import { getWeightOverview } from "@/lib/server/weight/store";

const { familyGroups, familyMembers, familyInvites, familyGoals, familyMemberShares, users } =
  schema;
const groupName = z.string().trim().min(1).max(120);
export const groupInput = z.strictObject({ name: groupName });
export const sharesInput = z.record(z.enum(shareFields), z.boolean());
export const familyGoalInput = z
  .strictObject({
    title: z.string().trim().min(1).max(160),
    metric: z.enum(familyMetrics),
    target: z.int().min(1).max(250_000_000),
    starts_on: diaryDate,
    ends_on: diaryDate,
  })
  .refine(
    (value) => value.starts_on <= value.ends_on && diffDays(value.starts_on, value.ends_on) <= 365,
  );
const emptyShares = {
  weight: false,
  workouts: false,
  nutrition: false,
  water: false,
  steps: false,
  habits: false,
};
const membershipKey = (userId: number, groupId: number) =>
  and(eq(familyMembers.userId, userId), eq(familyMembers.groupId, groupId));
const shareKey = (userId: number, groupId: number) =>
  and(eq(familyMemberShares.userId, userId), eq(familyMemberShares.groupId, groupId));
const ownerKey = (userId: number, groupId: number) =>
  and(eq(familyGroups.ownerId, userId), eq(familyGroups.id, groupId));
const groupLock = (id: number) => `fitapp:family:${id}`;

async function isOwner(userId: number, id: number) {
  const [owner] = await db
    .select({ id: familyGroups.id })
    .from(familyGroups)
    .where(ownerKey(userId, id));
  return Boolean(owner);
}

async function member(userId: number, groupId: number) {
  const [row] = await db.select().from(familyMembers).where(membershipKey(userId, groupId));
  return row;
}

export async function listFamilyGroups(userId: number) {
  return db
    .select({ id: familyGroups.id, name: familyGroups.name, role: familyMembers.role })
    .from(familyMembers)
    .innerJoin(familyGroups, eq(familyMembers.groupId, familyGroups.id))
    .where(eq(familyMembers.userId, userId));
}

export async function createFamilyGroup(userId: number, name: string) {
  const id = await transaction(function* () {
    const groupId = (yield insertId(familyGroups.id, (tx) =>
      tx.insert(familyGroups).values({ name, ownerId: userId }),
    )) as number;
    yield write((tx) => tx.insert(familyMembers).values({ groupId, userId, role: "owner" }));
    return groupId;
  });
  return { id, name, role: "owner" };
}

export async function getFamilyGroup(userId: number, id: number) {
  const own = await member(userId, id);
  if (!own) return null;
  const [[group], members, [shares], goals] = await Promise.all([
    db
      .select({ id: familyGroups.id, name: familyGroups.name })
      .from(familyGroups)
      .where(eq(familyGroups.id, id)),
    db
      .select({ id: familyMembers.userId, role: familyMembers.role, name: users.name })
      .from(familyMembers)
      .innerJoin(users, eq(users.id, familyMembers.userId))
      .where(eq(familyMembers.groupId, id)),
    db.select().from(familyMemberShares).where(shareKey(userId, id)),
    db
      .select()
      .from(familyGoals)
      .where(and(eq(familyGoals.groupId, id), isNull(familyGoals.archivedAt))),
  ]);
  if (!group) return null;
  return {
    ...group,
    user_id: userId,
    role: own.role,
    members,
    shares: Object.fromEntries(shareFields.map((key) => [key, shares?.[key] ?? false])),
    goals: goals.map((row) => ({
      id: row.id,
      title: row.title,
      metric: row.metric,
      target: Number(row.targetValue),
      starts_on: row.startsOn,
      ends_on: row.endsOn,
    })),
  };
}

export async function renameFamilyGroup(userId: number, id: number, name: string) {
  return Boolean(
    await updateReturning(
      familyGroups,
      familyGroups.id,
      id,
      { name, updatedAt: utcTimestamp() },
      eq(familyGroups.ownerId, userId),
    ),
  );
}

export async function removeFamilyGroup(userId: number, id: number) {
  return withDbLock(groupLock(id), async () =>
    Boolean(
      await deleteReturning(familyGroups, familyGroups.id, id, eq(familyGroups.ownerId, userId)),
    ),
  );
}

export async function removeFamilyMember(userId: number, groupId: number, target: number) {
  return withDbLock(groupLock(groupId), async () => {
    const own = await member(userId, groupId);
    if (!own || (userId !== target && own.role !== "owner")) return false;
    const candidate = await member(target, groupId);
    if (!candidate || candidate.role === "owner") return false;
    await transaction(function* () {
      yield write((tx) => tx.delete(familyMemberShares).where(shareKey(target, groupId)));
      yield write((tx) => tx.delete(familyMembers).where(membershipKey(target, groupId)));
    });
    return true;
  });
}

export async function transferFamilyGroup(userId: number, id: number, target: number) {
  return withDbLock(groupLock(id), async () => {
    if (userId === target || !(await isOwner(userId, id)) || !(await member(target, id)))
      return false;
    await transaction(function* () {
      yield write((tx) =>
        tx
          .update(familyGroups)
          .set({ ownerId: target, updatedAt: utcTimestamp() })
          .where(ownerKey(userId, id)),
      );
      yield write((tx) =>
        tx.update(familyMembers).set({ role: "member" }).where(membershipKey(userId, id)),
      );
      yield write((tx) =>
        tx.update(familyMembers).set({ role: "owner" }).where(membershipKey(target, id)),
      );
    });
    return true;
  });
}

export async function inviteFamilyMember(userId: number, groupId: number) {
  return withDbLock(groupLock(groupId), async () => {
    if (!(await isOwner(userId, groupId))) return null;
    const code = randomBytes(24).toString("base64url");
    const expiresAt = utcTimestamp(new Date(Date.now() + 7 * 86400_000));
    await db.insert(familyInvites).values({ groupId, code, expiresAt, createdBy: userId });
    return { code, expires_at: expiresAt };
  });
}

export async function acceptFamilyInvite(userId: number, code: string) {
  const [invite] = await db.select().from(familyInvites).where(eq(familyInvites.code, code));
  if (!invite) return null;
  return withDbLock(groupLock(invite.groupId), async () => {
    const [active] = await db
      .select()
      .from(familyInvites)
      .where(
        and(
          eq(familyInvites.id, invite.id),
          isNull(familyInvites.usedAt),
          gt(familyInvites.expiresAt, utcTimestamp()),
        ),
      );
    if (!active) return null;
    if (await member(userId, active.groupId)) return { id: active.groupId };
    const people = await db
      .select({ id: familyMembers.userId })
      .from(familyMembers)
      .where(eq(familyMembers.groupId, active.groupId))
      .limit(20);
    if (people.length >= 20) return null;
    await transaction(function* () {
      yield write((tx) =>
        tx.insert(familyMembers).values({ groupId: active.groupId, userId, role: "member" }),
      );
      yield write((tx) =>
        tx
          .update(familyInvites)
          .set({ usedBy: userId, usedAt: utcTimestamp() })
          .where(eq(familyInvites.id, active.id)),
      );
    });
    return { id: active.groupId };
  });
}

export async function setFamilyShares(
  userId: number,
  groupId: number,
  input: z.infer<typeof sharesInput>,
) {
  return withDbLock(groupLock(groupId), async () => {
    if (!(await member(userId, groupId))) return null;
    const set = { ...input, updatedAt: utcTimestamp() };
    await upsert(
      familyMemberShares,
      { groupId, userId, ...emptyShares, ...set },
      [familyMemberShares.groupId, familyMemberShares.userId],
      set,
    );
    return getFamilyGroup(userId, groupId);
  });
}

export async function saveFamilyGoal(
  userId: number,
  groupId: number,
  input: z.infer<typeof familyGoalInput>,
  id?: number,
) {
  return withDbLock(groupLock(groupId), async () => {
    if (!(await isOwner(userId, groupId))) return null;
    const values = {
      title: input.title,
      metric: input.metric,
      targetValue: input.target.toFixed(2),
      startsOn: input.starts_on,
      endsOn: input.ends_on,
      updatedAt: utcTimestamp(),
    };
    if (id !== undefined)
      return updateReturning(
        familyGoals,
        familyGoals.id,
        id,
        values,
        eq(familyGoals.groupId, groupId),
      );
    const active = await db
      .select({ id: familyGoals.id })
      .from(familyGoals)
      .where(and(eq(familyGoals.groupId, groupId), isNull(familyGoals.archivedAt)))
      .limit(20);
    if (active.length >= 20) return null;
    return insertReturning(familyGoals, { ...values, groupId, createdBy: userId }, familyGoals.id);
  });
}

export async function archiveFamilyGoal(userId: number, groupId: number, id: number) {
  return withDbLock(groupLock(groupId), async () => {
    if (!(await isOwner(userId, groupId))) return false;
    const now = utcTimestamp();
    return Boolean(
      await updateReturning(
        familyGoals,
        familyGoals.id,
        id,
        { archivedAt: now, updatedAt: now },
        eq(familyGoals.groupId, groupId),
      ),
    );
  });
}

export async function familyProgress(userId: number, groupId: number, from: string, to: string) {
  const group = await getFamilyGroup(userId, groupId);
  if (!group) return null;
  const permissions = await db
    .select()
    .from(familyMemberShares)
    .where(eq(familyMemberShares.groupId, groupId));
  const map = new Map(permissions.map((row) => [row.userId, row]));
  const activeGoals = group.goals.filter((goal) => goal.starts_on <= to && goal.ends_on >= from);
  const period = [
    from,
    to,
    ...activeGoals.flatMap((goal) => [goal.starts_on, goal.ends_on]),
  ].sort();
  const contributions = await Promise.all(
    group.members.map(async ({ id, name }) => {
      const share = map.get(id) ?? emptyShares;
      const [history, weight] = await Promise.all([
        shareFields.some((key) => key !== "weight" && share[key])
          ? reportDays(id, period[0], period[period.length - 1])
          : [],
        share.weight ? getWeightOverview(id, to, from, to) : null,
      ]);
      const score = (start: string, end: string) => {
        const days = history.filter(
          (day) => day.date >= start && day.date <= end && day.mode !== "break",
        );
        return {
          log_days: share.nutrition ? days.filter((day) => day.food_logged).length : null,
          workouts: share.workouts
            ? days.reduce((count, day) => count + day.workouts + day.cardio_sessions, 0)
            : null,
          steps: share.steps ? days.reduce((count, day) => count + (day.steps ?? 0), 0) : null,
          water_days: share.water ? days.filter((day) => day.water_goal_met).length : null,
          habit_days: share.habits
            ? days.reduce((count, day) => count + day.habits_completed, 0)
            : null,
        };
      };
      return {
        id,
        name,
        ...score(from, to),
        weight: weight?.latest?.weight_kg ?? null,
        goals: activeGoals.map(({ id, metric, starts_on, ends_on }) => ({
          id,
          value: score(starts_on, ends_on)[metric as (typeof familyMetrics)[number]],
        })),
      };
    }),
  );
  return {
    from,
    to,
    members: contributions,
    goals: activeGoals.map((goal) => ({
      ...goal,
      value: contributions.reduce(
        (sum, member) => sum + (member.goals.find(({ id }) => id === goal.id)?.value ?? 0),
        0,
      ),
    })),
  };
}
