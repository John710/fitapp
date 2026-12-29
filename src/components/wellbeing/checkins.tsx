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
import { useT } from "@/i18n/client";
import { parseTimestamp } from "@/lib/dates";
import { DayField, useDayResource, WaitForData } from "./day-data";
import { RecordSource } from "./record-source";

const scores = ["mood", "energy", "recovery", "pain"] as const;
interface Day {
  date: string;
  today: string;
  timezone: string;
  sleep: {
    duration_min: number;
    bedtime_at: string | null;
    wake_at: string | null;
    quality: number | null;
    source: string;
    updated_at: string;
  } | null;
  checkin:
    | (Partial<Record<(typeof scores)[number], number | null>> & {
        note: string | null;
        resting_hr: number | null;
      })
    | null;
}

function localInput(value: string | null | undefined) {
  if (!value) return "";
  const date = parseTimestamp(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function numeric(form: FormData, key: string) {
  const value = form.get(key);
  return value ? Number(value) : null;
}

export function CheckinsScreen({
  compact = false,
  initialDate,
}: {
  compact?: boolean;
  initialDate?: string;
}) {
  const t = useT();
  const [date, setDate] = useState(initialDate);
  const task = useProfileTask();
  const revision = useQuickLogRevision();
  const result = useDayResource<Day>(`/api/v1/wellbeing${date ? `?date=${date}` : ""}`, revision);
  const data = result.data;
  if (!data)
    return (
      <ProfileSection title={t("wellbeing.title")}>
        <WaitForData {...result} />
      </ProfileSection>
    );
  const day = data;
  function sleep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const bedtime = String(form.get("bedtime") ?? "");
    const wake = String(form.get("wake") ?? "");
    void task.run(async () => {
      await profileMutation(`/api/v1/sleep/${day.date}`, "PUT", {
        bedtime_at: bedtime ? new Date(bedtime).toISOString() : null,
        wake_at: wake ? new Date(wake).toISOString() : null,
        duration_min: numeric(form, "duration") ?? undefined,
        quality: numeric(form, "quality"),
      });
      result.reload();
    }, t("suiteProfile.saved"));
  }
  function checkin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      [...scores, "resting_hr"].map((key) => [key, numeric(form, key)]),
    );
    void task.run(async () => {
      await profileMutation(`/api/v1/checkins/${day.date}`, "PUT", {
        ...values,
        note: form.get("note") || null,
      });
      result.reload();
    }, t("suiteProfile.saved"));
  }
  if (compact)
    return (
      <ProfileSection title={t("wellbeing.title")}>
        <p className="text-sm">
          {day.sleep
            ? t("wellbeing.sleepTotal", { minutes: day.sleep.duration_min })
            : t("wellbeing.noSleep")}
        </p>
        {day.checkin?.energy != null && (
          <p className="text-sm">
            {t("wellbeing.energy")} · {day.checkin.energy}/5
          </p>
        )}
        <Link href="/wellbeing" className="btn btn-outline btn-sm self-start">
          {t("wellbeing.open")}
        </Link>
      </ProfileSection>
    );
  return (
    <div className="flex flex-col gap-4">
      <DayField date={date ?? day.date} onChange={setDate} />
      <ProfileFeedback {...task} />
      <ProfileSection
        title={t("wellbeing.sleep")}
        hint={t("wellbeing.sleepHint", { timezone: day.timezone })}
      >
        {day.sleep && (
          <RecordSource
            source={day.sleep.source}
            updatedAt={day.sleep.updated_at}
            timezone={day.timezone}
          />
        )}
        <form
          key={day.date + (day.sleep?.updated_at ?? "")}
          onSubmit={sleep}
          className="flex flex-col gap-3"
        >
          <fieldset
            className="grid gap-3 sm:grid-cols-2"
            disabled={task.pending || (date !== undefined && date !== day.date)}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.bedtime")}
              <input
                type="datetime-local"
                name="bedtime"
                className="input w-full"
                defaultValue={localInput(day.sleep?.bedtime_at)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.wake")}
              <input
                type="datetime-local"
                name="wake"
                className="input w-full"
                defaultValue={localInput(day.sleep?.wake_at)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.duration")}
              <input
                type="number"
                name="duration"
                min={1}
                max={1440}
                className="input w-full"
                defaultValue={day.sleep?.duration_min ?? ""}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.quality")}
              <input
                type="number"
                name="quality"
                min={1}
                max={5}
                className="input w-full"
                defaultValue={day.sleep?.quality ?? ""}
              />
            </label>
          </fieldset>
          <div className="flex gap-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={task.pending || (date !== undefined && date !== day.date)}
            >
              {t("suiteProfile.save")}
            </button>
            {day.sleep && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await profileMutation(`/api/v1/sleep/${day.date}`, "DELETE");
                    result.reload();
                  })
                }
              >
                {t("common.delete")}
              </button>
            )}
          </div>
        </form>
      </ProfileSection>
      <ProfileSection title={t("wellbeing.checkin")}>
        <form key={day.date} onSubmit={checkin} className="flex flex-col gap-3">
          <fieldset
            className="grid gap-3 sm:grid-cols-2"
            disabled={task.pending || (date !== undefined && date !== day.date)}
          >
            {scores.map((key) => (
              <label key={key} className="flex flex-col gap-1 text-sm">
                {t(`wellbeing.${key}`)}
                <input
                  type="number"
                  name={key}
                  min={key === "pain" ? 0 : 1}
                  max={5}
                  className="input w-full"
                  defaultValue={day.checkin?.[key] ?? ""}
                />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.restingHr")}
              <input
                type="number"
                name="resting_hr"
                min={25}
                max={250}
                className="input w-full"
                defaultValue={day.checkin?.resting_hr ?? ""}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              {t("weightLog.note")}
              <textarea
                name="note"
                maxLength={4000}
                className="textarea w-full"
                defaultValue={day.checkin?.note ?? ""}
              />
            </label>
          </fieldset>
          <div className="flex gap-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={task.pending || (date !== undefined && date !== day.date)}
            >
              {t("suiteProfile.save")}
            </button>
            {day.checkin && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await profileMutation(`/api/v1/checkins/${day.date}`, "DELETE");
                    result.reload();
                  })
                }
              >
                {t("common.delete")}
              </button>
            )}
          </div>
        </form>
      </ProfileSection>
    </div>
  );
}
