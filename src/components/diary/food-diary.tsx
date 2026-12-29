"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useQuickLog } from "@/components/quick-log/provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useDayResource } from "@/components/wellbeing/day-data";
import { useI18n, useT } from "@/i18n/client";
import { addDays } from "@/lib/dates";
import {
  diaryNutrients,
  type FoodDiaryDay,
  type FoodEntry,
  firstDiaryDate,
  isDiaryDate,
  lastDiaryDate,
  type MealSlot,
  mealSlots,
  sumFoodEntries,
} from "@/lib/food-diary";
import { FoodEntryDialog } from "./food-entry-dialog";

function dayHref(day: string) {
  return `/diary?date=${encodeURIComponent(day)}`;
}

export function FoodDiary({ date, summaryOnly = false }: { date?: string; summaryOnly?: boolean }) {
  const t = useT();
  const [day, setDay] = useState<FoodDiaryDay | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  const task = useProfileTask();
  const { open, revision: logRevision } = useQuickLog();

  // biome-ignore lint/correctness/useExhaustiveDependencies: the retry counter starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    const query = date ? `?date=${encodeURIComponent(date)}` : "";
    void profileRequest<FoodDiaryDay>(`/api/v1/food-entries${query}`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setDay(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [date, revision, logRevision]);

  if (!day) {
    return (
      <ProfileSection title={t("foodDiary.summary")}>
        {failed ? (
          <div className="flex items-center justify-between gap-3">
            <p role="alert" className="text-error text-sm">
              {t("suiteProfile.error")}
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setFailed(false);
                retry((value) => value + 1);
              }}
            >
              {t("suiteProfile.retry")}
            </button>
          </div>
        ) : (
          <div
            role="status"
            aria-label={t("suiteProfile.loading")}
            className="skeleton h-32 w-full"
          />
        )}
      </ProfileSection>
    );
  }

  function updateEntries(change: (entries: FoodEntry[]) => FoodEntry[]) {
    setDay((previous) => {
      if (!previous) return previous;
      const entries = change(previous.entries);
      return {
        ...previous,
        entries,
        totals: sumFoodEntries(previous.mode === "normal" ? entries : []),
      };
    });
    retry((value) => value + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      {!summaryOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DiaryCalendar date={day.date} today={day.today} />
          {day.mode === "normal" && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => open({ kind: "food", date: day.date })}
            >
              <Plus className="size-4" aria-hidden /> {t("experience.logFood")}
            </button>
          )}
        </div>
      )}
      {!summaryOnly && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          {t("foodDiary.dayMode")}
          <select
            className="select select-sm"
            value={day.mode}
            disabled={task.pending}
            onChange={(event) => {
              const mode = event.target.value;
              void task.run(async () =>
                setDay(
                  await profileMutation<FoodDiaryDay>(`/api/v1/day-flags/${day.date}`, "PUT", {
                    mode,
                  }),
                ),
              );
            }}
          >
            {(["normal", "soft", "break"] as const).map((mode) => (
              <option value={mode} key={mode}>
                {t(`foodDiary.modes.${mode}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      <ProfileFeedback {...task} />
      {day.mode === "normal" ? (
        <DailyTotals day={day} summaryOnly={summaryOnly} />
      ) : (
        <ProfileSection
          title={t(`foodDiary.modes.${day.mode}`)}
          hint={t(`foodDiary.modeHints.${day.mode}`)}
        >
          {day.mode === "soft" &&
            mealSlots.map((meal) => (
              <label key={meal} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="checkbox"
                  disabled={task.pending || summaryOnly}
                  checked={day.marks.includes(meal)}
                  onChange={(event) => {
                    const method = event.target.checked ? "PUT" : "DELETE";
                    void task.run(async () =>
                      setDay(
                        await profileMutation<FoodDiaryDay>(
                          `/api/v1/meal-marks/${day.date}/${meal}`,
                          method,
                        ),
                      ),
                    );
                  }}
                />
                {t(`foodDiary.meals.${meal}`)}
              </label>
            ))}
          {summaryOnly && (
            <Link href="/diary" className="btn btn-outline self-start">
              {t("foodDiary.openDiary")}
            </Link>
          )}
        </ProfileSection>
      )}
      <p className="text-base-content/70 text-sm">{t("foodDiary.streak", day.streak)}</p>
      {!summaryOnly && day.mode !== "soft" && (
        <DiaryMeals day={day} updateEntries={updateEntries} replaceDay={setDay} />
      )}
    </div>
  );
}

function DiaryCalendar({ date, today }: { date: string; today: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-end gap-2">
      {date > firstDiaryDate && (
        <Link
          href={dayHref(addDays(date, -1))}
          className="btn btn-square btn-ghost"
          aria-label={t("foodDiary.previousDay")}
        >
          <ChevronLeft size={18} aria-hidden />
        </Link>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">{t("foodDiary.date")}</span>
        <input
          type="date"
          className="input"
          defaultValue={date}
          min={firstDiaryDate}
          max={lastDiaryDate}
          onChange={(event) => {
            if (isDiaryDate(event.target.value)) router.push(dayHref(event.target.value));
          }}
        />
      </label>
      {date < lastDiaryDate && (
        <Link
          href={dayHref(addDays(date, 1))}
          className="btn btn-square btn-ghost"
          aria-label={t("foodDiary.nextDay")}
        >
          <ChevronRight size={18} aria-hidden />
        </Link>
      )}
      {date !== today && (
        <Link href="/diary" className="btn btn-ghost">
          {t("nav.today")}
        </Link>
      )}
    </div>
  );
}

function DailyTotals({ day, summaryOnly }: { day: FoodDiaryDay; summaryOnly: boolean }) {
  const { locale, t } = useI18n();
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const remaining = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    signDisplay: "negative",
  });

  return (
    <ProfileSection title={t("foodDiary.summary")}>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th scope="col">{t("foodDiary.nutrient")}</th>
              <th scope="col" className="text-right">
                {t("foodDiary.logged")}
              </th>
              {day.target && (
                <th scope="col" className="text-right">
                  {t("foodDiary.target")}
                </th>
              )}
              {day.target && (
                <th scope="col" className="text-right">
                  {t("foodDiary.remaining")}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {diaryNutrients.map((key) => (
              <tr key={key}>
                <th scope="row">{t(`nutritionTargets.${key}`)}</th>
                <td className="text-right tabular-nums">{format.format(day.totals[key])}</td>
                {day.target && (
                  <td className="text-right tabular-nums">{format.format(day.target[key])}</td>
                )}
                {day.target && (
                  <td className="text-right tabular-nums">
                    {remaining.format(day.target[key] - day.totals[key])}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!day.target && (
        <Link href="/settings/targets" className="link self-start text-sm">
          {t("foodDiary.setTargets")}
        </Link>
      )}
      {day.fiber_g !== null && (
        <p className="text-sm">
          {t("foodDiary.fiberSummary", {
            logged: format.format(day.fiber_g),
            target: day.target?.fiber_g == null ? "—" : format.format(day.target.fiber_g),
          })}
        </p>
      )}
      {summaryOnly && (
        <Link href="/diary" className="btn btn-outline self-start">
          {t("foodDiary.openDiary")}
        </Link>
      )}
    </ProfileSection>
  );
}

function DiaryMeals({
  day,
  updateEntries,
  replaceDay,
}: {
  day: FoodDiaryDay;
  updateEntries: (change: (entries: FoodEntry[]) => FoodEntry[]) => void;
  replaceDay: (day: FoodDiaryDay) => void;
}) {
  const { locale, t } = useI18n();
  const format = new Intl.NumberFormat(locale);
  const [dialog, setDialog] = useState<{ meal: MealSlot; entry?: FoodEntry } | null>(null);
  const confirm = useConfirm();
  const task = useProfileTask();
  const yesterday =
    day.mode === "normal" && day.date > firstDiaryDate ? addDays(day.date, -1) : null;
  const previous = useDayResource<FoodDiaryDay>(
    yesterday ? `/api/v1/food-entries?date=${yesterday}` : null,
  );
  const requests = useRef<Partial<Record<MealSlot, string>>>({});

  function repeat(meal: MealSlot) {
    void task.run(async () => {
      requests.current[meal] ??= crypto.randomUUID();
      replaceDay(
        await profileMutation<FoodDiaryDay>("/api/v1/food-entries/repeat", "POST", {
          date: day.date,
          meal,
          request_id: requests.current[meal],
        }),
      );
      delete requests.current[meal];
    }, t("suiteProfile.saved"));
  }

  function save(entry: FoodEntry) {
    updateEntries((entries) =>
      [...entries.filter((row) => row.id !== entry.id), entry].sort((a, b) => a.id - b.id),
    );
    setDialog(null);
  }

  async function remove(entry: FoodEntry) {
    if (
      !(await confirm({
        title: t("foodDiary.deleteEntry"),
        description: t("foodDiary.deletePrompt", { name: entry.name }),
        confirmLabel: t("common.delete"),
        danger: true,
      }))
    )
      return;
    await task.run(async () => {
      await profileMutation(`/api/v1/food-entries/${entry.id}`, "DELETE");
      updateEntries((entries) => entries.filter((row) => row.id !== entry.id));
    });
  }

  return (
    <>
      <ProfileFeedback {...task} />
      <div className="grid gap-4 md:grid-cols-2">
        {mealSlots.map((slot) => {
          const entries = day.entries.filter((entry) => entry.meal_slot === slot);
          const label = t(`foodDiary.meals.${slot}`);
          return (
            <ProfileSection key={slot} title={label}>
              {entries.length === 0 ? (
                <p className="text-base-content/70 text-sm">{t("foodDiary.emptyMeal")}</p>
              ) : (
                <ul className="divide-y divide-base-300">
                  {entries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-start justify-between gap-2 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium break-words">{entry.name}</p>
                        <p className="text-base-content/70 text-sm">
                          {t("foodDiary.entrySummary", {
                            kcal: format.format(entry.kcal),
                            protein: format.format(entry.protein_g),
                            carbs: format.format(entry.carbs_g),
                            fat: format.format(entry.fat_g),
                          })}
                          {entry.source === "quick" &&
                            entry.quantity_g !== null &&
                            ` · ${t("foodDiary.grams", { value: format.format(entry.quantity_g) })}`}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        {(entry.source === "quick" || entry.product_id || entry.recipe_id) && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            disabled={task.pending}
                            aria-label={t("foodDiary.editNamed", { name: entry.name })}
                            onClick={() => setDialog({ meal: slot, entry })}
                          >
                            {t("common.edit")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          disabled={task.pending}
                          aria-label={t("foodDiary.deleteNamed", { name: entry.name })}
                          onClick={() => void remove(entry)}
                        >
                          {t("common.delete")}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm self-start"
                  aria-label={t("foodDiary.addToMeal", { meal: label })}
                  onClick={() => setDialog({ meal: slot })}
                >
                  <Plus size={16} aria-hidden />
                  {t("common.add")}
                </button>
                {yesterday &&
                  previous.data?.date === yesterday &&
                  previous.data.entries.some((item) => item.meal_slot === slot) && (
                    <button
                      className="btn btn-ghost btn-sm"
                      type="button"
                      disabled={task.pending}
                      onClick={() => repeat(slot)}
                    >
                      {t(`experience.repeatMeals.${slot}`)}
                    </button>
                  )}
              </div>
            </ProfileSection>
          );
        })}
      </div>
      {dialog && (
        <FoodEntryDialog
          date={day.date}
          meal={dialog.meal}
          entry={dialog.entry}
          onSave={save}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
