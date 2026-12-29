"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { useState } from "react";
import { ProfileSection } from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { type MuscleGroup, muscleGroups } from "@/data/exercises";
import { useT } from "@/i18n/client";
import { addDays, parseDateOnly } from "@/lib/dates";
import { isDiaryDate } from "@/lib/food-diary";
import { summarizeMuscleWeek, type WorkoutMuscleWeek } from "@/lib/strength-muscles";
import { MuscleFigure } from "./muscle-figure";

export function MuscleMapScreen() {
  const t = useT();
  const locale = useLocale();
  const [navigation, setNavigation] = useState<{ current: string; selected: string }>();
  const path = "/api/v1/workouts/muscles";
  const resource = useDayResource<WorkoutMuscleWeek>(
    navigation ? `${path}?week=${navigation.selected}` : path,
  );
  const week = navigation?.selected ?? resource.data?.week;
  const end = week && addDays(week, 6);
  const current = navigation?.current ?? resource.data?.week;
  const previous = week && addDays(week, -7);
  const next = week && addDays(week, 7);
  const ready = resource.data?.week === week ? resource.data : undefined;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  function go(selected: string | undefined) {
    if (current && isDiaryDate(selected)) setNavigation({ current, selected });
  }

  return (
    <>
      <Link href="/workouts" className="btn btn-outline self-start">
        {t("strength.title")}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={!isDiaryDate(previous)}
          onClick={() => go(previous)}
        >
          {t("strength.previousWeek")}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!current || current === week}
          onClick={() => go(current)}
        >
          {t("strength.thisWeek")}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={!isDiaryDate(next) || !isDiaryDate(addDays(next, 6))}
          onClick={() => go(next)}
        >
          {t("strength.nextWeek")}
        </button>
        {week && end && (
          <p aria-live="polite" className="text-sm">
            {date.formatRange(parseDateOnly(week), parseDateOnly(end))}
          </p>
        )}
      </div>
      {ready && !resource.failed ? (
        <MuscleWeek key={ready.week} data={ready} date={date} />
      ) : (
        <WaitForData {...resource} />
      )}
    </>
  );
}

function MuscleWeek({ data, date }: { data: WorkoutMuscleWeek; date: Intl.DateTimeFormat }) {
  const t = useT();
  const [sessionId, setSessionId] = useState(0);
  const [selection, setSelection] = useState<MuscleGroup>();
  const sessions = sessionId
    ? data.sessions.filter((session) => session.id === sessionId)
    : data.sessions;
  const activity = summarizeMuscleWeek(sessions);
  const sortedGroups = muscleGroups.toSorted((first, second) => setTotal(second) - setTotal(first));
  const selected = selection ?? sortedGroups[0];
  const muscle = activity.get(selected);
  const items = [...(muscle?.exercises.values() ?? [])].sort(
    (first, second) => second.primary + second.secondary - first.primary - first.secondary,
  );
  const figureProps = {
    activity,
    selected,
    onSelect: setSelection,
  };

  function setTotal(group: MuscleGroup) {
    const counts = activity.get(group);
    return (counts?.primary ?? 0) + (counts?.secondary ?? 0);
  }

  return (
    <>
      {data.sessions.length > 0 ? (
        <label className="flex max-w-sm flex-col gap-1 text-sm">
          {t("strength.muscleMap.scope")}
          <select
            className="select w-full"
            value={sessionId}
            onChange={(event) => {
              setSessionId(Number(event.target.value));
              setSelection(undefined);
            }}
          >
            <option value={0}>{t("strength.muscleMap.wholeWeek")}</option>
            {data.sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {date.format(parseDateOnly(session.date))} · {session.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-sm text-base-content/70">{t("strength.muscleMap.emptyWeek")}</p>
      )}
      <div className="grid gap-4 rounded-box border border-base-300 bg-base-100 p-3 sm:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] sm:items-center sm:p-4">
        <div className="grid grid-cols-2 gap-3">
          <MuscleFigure side="front" {...figureProps} />
          <MuscleFigure side="back" {...figureProps} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-sm bg-primary" />
              {t("strength.muscleMap.primary")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-sm bg-secondary" />
              {t("strength.muscleMap.secondaryOnly")}
            </span>
          </div>
          <p className="text-sm text-base-content/70">{t("strength.muscleMap.scale")}</p>
          <div className="flex flex-wrap gap-2">
            {muscleGroups.map((group) => (
              <button
                type="button"
                key={group}
                aria-pressed={selected === group}
                className={`btn btn-sm ${selected === group ? "btn-primary" : "btn-outline"}`}
                onClick={() => setSelection(group)}
              >
                {t(`strength.groups.${group}`)}
                <span className="tabular-nums">
                  {setTotal(group).toLocaleString(date.resolvedOptions().locale)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div id="muscle-map-details" className="scroll-mt-24 scroll-mb-20" aria-live="polite">
        <ProfileSection title={t(`strength.groups.${selected}`)}>
          {items.length > 0 ? (
            <>
              <p className="text-sm text-base-content/75">
                {t("strength.muscleMap.counts", {
                  primary: muscle?.primary ?? 0,
                  secondary: muscle?.secondary ?? 0,
                })}
              </p>
              <ul className="divide-y divide-base-300">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                  >
                    <Link href={`/workouts/progress/${item.id}`} className="link link-hover">
                      {item.name}
                    </Link>
                    <span className="text-sm text-base-content/70">
                      {t("strength.muscleMap.counts", {
                        primary: item.primary,
                        secondary: item.secondary,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-base-content/70">{t("strength.muscleMap.emptyGroup")}</p>
          )}
        </ProfileSection>
      </div>
    </>
  );
}
