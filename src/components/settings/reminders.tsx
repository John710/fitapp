"use client";

import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { mealSlots } from "@/lib/food-diary";
import { reminderKinds } from "@/lib/reminders";

interface Reminder {
  id: number;
  kind: (typeof reminderKinds)[number];
  time_local: string;
  weekday: number | null;
  ref_id: number | null;
  enabled: boolean;
}
interface NamedItem {
  id: number;
  name: string;
}

export function ReminderSettings() {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const [kind, setKind] = useState<Reminder["kind"]>("water");
  const resource = useDayResource<Reminder[]>("/api/v1/reminders");
  const items = useDayResource<{ habits: NamedItem[]; supplements: NamedItem[] }>("/api/v1/today");
  const telegram = useDayResource<{ configured: boolean; link: unknown }>("/api/v1/telegram/link");

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const to = form.get("to");
    const slot = form.get("slot");
    const settings = to
      ? { to, every_minutes: Number(form.get("every")) }
      : slot
        ? { meal_slot: slot }
        : null;
    void task.run(async () => {
      await profileMutation("/api/v1/reminders", "POST", {
        kind,
        time_local: form.get("time"),
        weekday: Number(form.get("weekday")) || null,
        ref_id: Number(form.get("reference")) || null,
        channel: form.get("channel") ?? "push",
        settings,
      });
      resource.reload();
    }, t("suiteProfile.saved"));
  }

  return (
    <ProfileSection title={t("reminders.title")} hint={t("reminders.hint")}>
      {!resource.data || resource.failed ? (
        <WaitForData {...resource} />
      ) : (
        <ul className="divide-y divide-base-300">
          {resource.data.map((row) => (
            <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={row.id}>
              <div>
                <span className="font-medium">{t(`reminders.kinds.${row.kind}`)}</span>
                <p className="text-sm text-base-content/65">
                  {row.time_local}
                  {row.weekday ? ` · ${t(`strength.weekdays.${row.weekday}`)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="label text-sm">
                  <input
                    type="checkbox"
                    className="toggle toggle-sm"
                    checked={row.enabled}
                    disabled={task.pending}
                    onChange={(event) => {
                      const enabled = event.target.checked;
                      void task.run(async () => {
                        await profileMutation(`/api/v1/reminders/${row.id}`, "PATCH", { enabled });
                        resource.reload();
                      });
                    }}
                  />
                  {t("reminders.enabled")}
                </label>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-error"
                  disabled={task.pending}
                  onClick={async () => {
                    if (await confirm({ description: t("reminders.delete"), danger: true })) {
                      void task.run(async () => {
                        await profileMutation(`/api/v1/reminders/${row.id}`, "DELETE");
                        resource.reload();
                      });
                    }
                  }}
                >
                  {t("common.delete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="flex flex-col gap-3" onSubmit={add}>
        <fieldset className="grid gap-3 sm:grid-cols-2" disabled={task.pending}>
          <label className="flex flex-col gap-1 text-sm">
            {t("reminders.type")}
            <select
              className="select w-full"
              value={kind}
              onChange={(event) => setKind(event.target.value as Reminder["kind"])}
            >
              {reminderKinds.map((value) => (
                <option value={value} key={value}>
                  {t(`reminders.kinds.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("reminders.time")}
            <input name="time" type="time" required className="input w-full" defaultValue="19:00" />
          </label>
          {Boolean(telegram.data?.configured && telegram.data.link) && (
            <label className="flex flex-col gap-1 text-sm">
              {t("telegram.channel")}
              <select name="channel" className="select w-full">
                <option value="push">{t("telegram.push")}</option>
                <option value="telegram">Telegram</option>
              </select>
            </label>
          )}
          {kind === "water" && (
            <>
              <label className="flex flex-col gap-1 text-sm">
                {t("reminders.until")}
                <input name="to" type="time" className="input w-full" />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("reminders.interval")}
                <input
                  name="every"
                  type="number"
                  min={15}
                  max={720}
                  className="input w-full"
                  defaultValue={60}
                />
              </label>
            </>
          )}
          {(kind === "weekly_report" || kind === "weigh_in") && (
            <label className="flex flex-col gap-1 text-sm">
              {t("strength.weekday")}
              <select
                name="weekday"
                className="select w-full"
                defaultValue={kind === "weekly_report" ? "1" : ""}
                key={kind}
              >
                {kind === "weigh_in" && <option value="">{t("reminders.everyDay")}</option>}
                {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                  <option key={day} value={day}>
                    {t(`strength.weekdays.${day}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === "food_log" && (
            <label className="flex flex-col gap-1 text-sm">
              {t("reminders.meal")}
              <select name="slot" className="select w-full">
                <option value="">{t("strength.all")}</option>
                {mealSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {t(`foodDiary.meals.${slot}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(kind === "habit" || kind === "supplement") && (
            <label className="flex flex-col gap-1 text-sm">
              {t(`reminders.kinds.${kind}`)}
              <select
                name="reference"
                className="select w-full"
                defaultValue=""
                required
                key={kind}
              >
                <option value="">{t("reminders.choose")}</option>
                {(kind === "habit" ? items.data?.habits : items.data?.supplements)?.map(
                  ({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ),
                )}
              </select>
            </label>
          )}
        </fieldset>
        <ProfileFeedback {...task} reveal />
        <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
          {t("reminders.add")}
        </button>
      </form>
    </ProfileSection>
  );
}
