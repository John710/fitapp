"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useQuickLogRevision } from "@/components/quick-log/provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useT } from "@/i18n/client";
import { habitIcons } from "@/lib/wellbeing";
import { DayField, useDayResource, WaitForData } from "./day-data";

interface WaterDay {
  date: string;
  today: string;
  total_ml: number;
  target_ml: number | null;
  entries: { id: number; amount_ml: number; logged_on: string }[];
  streak: { current: number; best: number };
}
interface Habit {
  id: number;
  name: string;
  icon: string | null;
  target_type: "daily" | "weekly";
  weekly_target: number | null;
  is_archived: boolean;
  marked: boolean;
  streak: { current: number; best: number; week_total?: number };
}
interface Supplement {
  id: number;
  name: string;
  dosage: string | null;
  schedule_note: string | null;
  is_active: boolean;
  marked: boolean;
}
type List<T> = { date: string; today: string; items: T[] };

function Water({
  date,
  compact,
  onDate,
}: {
  date?: string;
  compact: boolean;
  onDate: (day: string) => void;
}) {
  const t = useT();
  const task = useProfileTask();
  const revision = useQuickLogRevision();
  const resource = useDayResource<WaterDay>(
    `/api/v1/water${date ? `?date=${date}` : ""}`,
    revision,
  );
  const { data } = resource;
  if (!data)
    return (
      <ProfileSection title={t("wellbeing.water")}>
        <WaitForData {...resource} />
      </ProfileSection>
    );
  const current = data;
  function add(amount: number) {
    void task.run(async () => {
      await profileMutation("/api/v1/water", "POST", {
        logged_on: current.date,
        amount_ml: amount,
        request_id: crypto.randomUUID(),
      });
      resource.reload();
    });
  }
  return (
    <ProfileSection title={t("wellbeing.water")}>
      {!compact && <DayField date={date ?? current.date} onChange={onDate} />}
      <div className="flex flex-wrap gap-3 text-sm">
        <span>
          {t("wellbeing.waterTotal", {
            amount: current.total_ml,
            target: current.target_ml ?? "—",
          })}
        </span>
        <span>{t("foodDiary.streak", current.streak)}</span>
      </div>
      {current.target_ml !== null && (
        <progress
          className="progress progress-primary w-full"
          aria-label={t("wellbeing.water")}
          value={Math.min(current.total_ml, current.target_ml)}
          max={current.target_ml}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={task.pending}
          onClick={() => add(250)}
        >
          {t("wellbeing.add250")}
        </button>
        {current.entries.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await profileMutation(`/api/v1/water/${current.entries[0].id}`, "DELETE");
                resource.reload();
              })
            }
          >
            {t("wellbeing.undoWater")}
          </button>
        )}
        {compact && (
          <Link href="/habits" className="btn btn-outline btn-sm">
            {t("wellbeing.habits")}
          </Link>
        )}
      </div>
      {!compact && (
        <div className="grid gap-3 sm:grid-cols-2">
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              add(Number(new FormData(event.currentTarget).get("amount")));
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.waterAmount")}
              <input
                name="amount"
                type="number"
                min={1}
                max={5000}
                className="input w-full"
                required
              />
            </label>
            <button type="submit" className="btn btn-outline" disabled={task.pending}>
              {t("common.add")}
            </button>
          </form>
          <form
            className="flex items-end gap-2"
            key={current.date}
            onSubmit={(event) => {
              event.preventDefault();
              const amount = Number(new FormData(event.currentTarget).get("target"));
              void task.run(async () => {
                await profileMutation("/api/v1/water-target", "PUT", {
                  effective_from: current.date,
                  amount_ml: amount,
                });
                resource.reload();
              }, t("suiteProfile.saved"));
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.waterTarget")}
              <input
                name="target"
                type="number"
                min={250}
                max={20000}
                className="input w-full"
                defaultValue={current.target_ml ?? ""}
                required
              />
            </label>
            <button type="submit" className="btn btn-outline" disabled={task.pending}>
              {t("suiteProfile.save")}
            </button>
          </form>
        </div>
      )}
      <ProfileFeedback {...task} />
    </ProfileSection>
  );
}

function TrackerList({
  date,
  kind,
  compact,
}: {
  date?: string;
  kind: "habits" | "supplements";
  compact: boolean;
}) {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const [editor, setEditor] = useState<Habit | Supplement | "new" | null>(null);
  const [archived, setArchived] = useState(false);
  const query = new URLSearchParams();
  if (date) query.set("date", date);
  if (archived) query.set(kind === "habits" ? "archived" : "inactive", "true");
  const resource = useDayResource<List<Habit | Supplement>>(`/api/v1/${kind}?${query}`);
  if (!resource.data)
    return (
      <ProfileSection title={t(`wellbeing.${kind}`)}>
        <WaitForData {...resource} />
      </ProfileSection>
    );
  const { date: current, items } = resource.data;
  if (compact && !items.length) return null;
  return (
    <ProfileSection title={t(`wellbeing.${kind}`)}>
      {!compact && (
        <div className="flex gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditor("new")}>
            {t("common.add")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-pressed={archived}
            onClick={() => setArchived(!archived)}
          >
            {t("wellbeing.showArchived")}
          </button>
        </div>
      )}
      {!items.length && <p className="text-sm">{t("foodCatalog.noResults")}</p>}
      <ul className="divide-y divide-base-300">
        {items.map((item) => {
          const inactive = "is_archived" in item ? item.is_archived : !item.is_active;
          return (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={item.marked}
                    disabled={inactive || task.pending}
                    onChange={(event) => {
                      const method = event.target.checked ? "PUT" : "DELETE";
                      void task.run(async () => {
                        await profileMutation(`/api/v1/${kind}/${item.id}/logs/${current}`, method);
                        resource.reload();
                      });
                    }}
                  />
                  {item.name}
                </label>
                {"streak" in item && (
                  <p className="text-base-content/70 text-sm">
                    {item.target_type === "weekly"
                      ? t("wellbeing.weeklyProgress", {
                          count: item.streak.week_total ?? 0,
                          target: item.weekly_target ?? 1,
                        })
                      : t("foodDiary.streak", item.streak)}
                  </p>
                )}
                {"dosage" in item && (item.dosage || item.schedule_note) && (
                  <p className="text-base-content/70 text-sm">
                    {[item.dosage, item.schedule_note].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              {!compact && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setEditor(item)}
                  >
                    {t("common.edit")}
                  </button>
                  {inactive ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        void task.run(async () => {
                          await profileMutation(
                            `/api/v1/${kind}/${item.id}`,
                            "PATCH",
                            kind === "habits" ? { is_archived: false } : { is_active: true },
                          );
                          resource.reload();
                        })
                      }
                    >
                      {t("wellbeing.restore")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={async () => {
                        if (
                          !(await confirm({
                            description: t("wellbeing.archivePrompt", { name: item.name }),
                          }))
                        )
                          return;
                        await task.run(async () => {
                          await profileMutation(`/api/v1/${kind}/${item.id}`, "DELETE");
                          resource.reload();
                        });
                      }}
                    >
                      {t("wellbeing.archive")}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ProfileFeedback {...task} />
      {editor && (
        <TrackerEditor
          kind={kind}
          item={editor === "new" ? undefined : editor}
          close={() => setEditor(null)}
          saved={() => {
            setEditor(null);
            resource.reload();
          }}
        />
      )}
    </ProfileSection>
  );
}

function TrackerEditor({
  kind,
  item,
  close,
  saved,
}: {
  kind: "habits" | "supplements";
  item?: Habit | Supplement;
  close: () => void;
  saved: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  const habit = item && "target_type" in item ? item : undefined;
  const supplement = item && "dosage" in item ? item : undefined;
  const [frequency, setFrequency] = useState(habit?.target_type ?? "daily");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const details =
      kind === "habits"
        ? {
            target_type: frequency,
            weekly_target: frequency === "weekly" ? Number(form.get("count")) : null,
            icon: form.get("icon") || null,
          }
        : { dosage: form.get("dosage") || null, schedule_note: form.get("schedule") || null };
    void task.run(async () => {
      await profileMutation(
        `/api/v1/${kind}${item ? `/${item.id}` : ""}`,
        item ? "PATCH" : "POST",
        { name: form.get("name"), ...details },
      );
      saved();
    });
  }
  return (
    <DialogShell
      title={t(`wellbeing.${kind}`)}
      closeLabel={t("common.close")}
      onClose={() => {
        if (!task.pending) close();
      }}
    >
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <fieldset className="grid gap-3" disabled={task.pending}>
          <label className="flex flex-col gap-1 text-sm">
            {t("wellbeing.name")}
            <input
              name="name"
              className="input w-full"
              maxLength={120}
              required
              defaultValue={item?.name}
            />
          </label>
          {kind === "habits" ? (
            <>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.frequency")}
                <select
                  className="select w-full"
                  value={frequency}
                  onChange={(event) => setFrequency(event.target.value as "daily" | "weekly")}
                >
                  <option value="daily">{t("wellbeing.daily")}</option>
                  <option value="weekly">{t("wellbeing.weekly")}</option>
                </select>
              </label>
              {frequency === "weekly" && (
                <label className="flex flex-col gap-1 text-sm">
                  {t("wellbeing.daysPerWeek")}
                  <input
                    name="count"
                    type="number"
                    min={1}
                    max={7}
                    required
                    defaultValue={habit?.weekly_target ?? 3}
                    className="input w-full"
                  />
                </label>
              )}
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.icon")}
                <select name="icon" className="select w-full" defaultValue={habit?.icon ?? ""}>
                  <option value="">{t("wellbeing.noIcon")}</option>
                  {habitIcons.map((icon) => (
                    <option key={icon} value={icon}>
                      {t(`wellbeing.icons.${icon}`)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.dosage")}
                <input
                  name="dosage"
                  className="input w-full"
                  maxLength={120}
                  defaultValue={supplement?.dosage ?? ""}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.schedule")}
                <input
                  name="schedule"
                  className="input w-full"
                  maxLength={255}
                  defaultValue={supplement?.schedule_note ?? ""}
                />
              </label>
            </>
          )}
        </fieldset>
        <ProfileFeedback {...task} />
        <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
          {t("suiteProfile.save")}
        </button>
      </form>
    </DialogShell>
  );
}

export function HabitsScreen({ compact = false }: { compact?: boolean }) {
  const [date, setDate] = useState<string>();
  return (
    <div className="flex flex-col gap-4">
      <Water date={date} compact={compact} onDate={setDate} />
      <TrackerList date={date} kind="habits" compact={compact} />
      <TrackerList date={date} kind="supplements" compact={compact} />
    </div>
  );
}
