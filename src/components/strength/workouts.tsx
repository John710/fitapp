"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useQuickLog } from "@/components/quick-log/provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { addDays } from "@/lib/dates";
import { isoMonday } from "@/lib/strength";
import type { ExerciseView, ScheduledView, WorkoutDetail, WorkoutView } from "./types";
import { WorkoutEditor } from "./workout-editor";

type Calendar = { today: string; from: string; to: string; scheduled: ScheduledView[] };

export function WorkoutsScreen() {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const { open, revision } = useQuickLog();
  const [offset, setOffset] = useState(0);
  const [editor, setEditor] = useState<{ workout: WorkoutDetail }>();
  const [moving, setMoving] = useState<ScheduledView>();
  const dates = useDayResource<{ today: string }>("/api/v1/calendar");
  const today = dates.data?.today;
  const from = today ? addDays(isoMonday(today), offset * 7) : "";
  const to = from ? addDays(from, 6) : "";
  const calendar = useDayResource<Calendar>(
    from ? `/api/v1/calendar?from=${from}&to=${to}` : "/api/v1/calendar",
    revision,
  );
  const history = useDayResource<WorkoutView[]>("/api/v1/workouts", revision);
  const exercises = useDayResource<ExerciseView[]>("/api/v1/exercises?archived=true");

  function reload() {
    calendar.reload();
    history.reload();
  }

  function changeSchedule(row: ScheduledView, payload: { scheduled_on?: string; status?: string }) {
    void task.run(async () => {
      await profileMutation(`/api/v1/scheduled-workouts/${row.id}`, "PATCH", payload);
      setMoving(undefined);
      reload();
    });
  }

  function saveDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (moving)
      changeSchedule(moving, {
        scheduled_on: String(new FormData(event.currentTarget).get("date")),
      });
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Link className="btn btn-outline" href="/cardio">
          {t("activity.title")}
        </Link>
        <button
          type="button"
          className="btn btn-primary"
          disabled={task.pending}
          onClick={() => open({ kind: "workout", date: today })}
        >
          {t("strength.logWorkout")}
        </button>
        <Link className="btn btn-outline" href="/workouts/plans">
          {t("strength.plans")}
        </Link>
        <Link className="btn btn-outline" href="/workouts/exercises">
          {t("strength.exercises")}
        </Link>
        <Link className="btn btn-outline" href="/workouts/muscles">
          {t("strength.muscleMap.title")}
        </Link>
      </div>
      {exercises.failed && <WaitForData {...exercises} />}
      {!moving && <ProfileFeedback {...task} />}
      <ProfileSection title={t("strength.calendar")}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={!today}
            onClick={() => setOffset(offset - 1)}
          >
            {t("strength.previousWeek")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!today || offset === 0}
            onClick={() => setOffset(0)}
          >
            {t("strength.thisWeek")}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={!today}
            onClick={() => setOffset(offset + 1)}
          >
            {t("strength.nextWeek")}
          </button>
          {from && (
            <span className="text-sm">
              {from} — {to}
            </span>
          )}
        </div>
        {!today ? (
          <WaitForData {...dates} />
        ) : calendar.failed || calendar.data?.from !== from ? (
          <WaitForData {...calendar} />
        ) : calendar.data.scheduled.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("strength.emptyCalendar")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {calendar.data.scheduled.map((row) => (
              <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={row.id}>
                <div>
                  <span className="font-medium">{row.name}</span>
                  <p className="text-sm text-base-content/65">
                    {row.scheduled_on} ·{" "}
                    {t(`strength.status.${row.overdue ? "overdue" : row.status}`)}
                  </p>
                </div>
                {row.status !== "completed" && (
                  <div className="flex flex-wrap gap-1">
                    {row.status === "planned" && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={task.pending}
                        onClick={() =>
                          open({ kind: "workout", date: row.scheduled_on, scheduledId: row.id })
                        }
                      >
                        {t("strength.startWorkout")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={() => {
                        task.setError(null);
                        setMoving(row);
                      }}
                    >
                      {t("strength.move")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={() =>
                        changeSchedule(row, {
                          status: row.status === "skipped" ? "planned" : "skipped",
                        })
                      }
                    >
                      {t(row.status === "skipped" ? "strength.restore" : "strength.skip")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
      <ProfileSection title={t("strength.history")}>
        {history.failed || !history.data ? (
          <WaitForData {...history} />
        ) : history.data.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("strength.emptyHistory")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {history.data.map((row) => (
              <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={row.id}>
                <div>
                  <span className="font-medium">{row.name}</span>
                  <p className="text-sm text-base-content/65">
                    {row.performed_on}
                    {row.volume ? ` · ${t("strength.volumeValue", { weight: row.volume })}` : ""}
                    {row.personal_record ? ` · ${t("strength.personalRecord")}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={task.pending}
                    onClick={() => open({ kind: "workout", date: today, repeatId: row.id })}
                  >
                    {t("experience.repeatWorkout")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={task.pending || !exercises.data}
                    onClick={() =>
                      void task.run(async () => {
                        setEditor({
                          workout: await profileRequest<WorkoutDetail>(
                            `/api/v1/workouts/${row.id}`,
                          ),
                        });
                      })
                    }
                  >
                    {t("common.edit")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-error"
                    disabled={task.pending}
                    onClick={async () => {
                      if (
                        await confirm({
                          description: t("strength.deleteWorkout", { name: row.name }),
                          danger: true,
                        })
                      ) {
                        void task.run(async () => {
                          await profileMutation(`/api/v1/workouts/${row.id}`, "DELETE");
                          reload();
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
      </ProfileSection>
      {editor && exercises.data && today && (
        <WorkoutEditor
          {...editor}
          exercises={exercises.data}
          today={today}
          onClose={() => setEditor(undefined)}
          onSave={() => {
            setEditor(undefined);
            reload();
          }}
        />
      )}
      {moving && (
        <DialogShell
          title={t("strength.move")}
          closeLabel={t("common.close")}
          onClose={() => {
            if (!task.pending) setMoving(undefined);
          }}
        >
          <form className="flex flex-col gap-3" onSubmit={saveDate}>
            <label className="flex flex-col gap-1 text-sm">
              {t("foodDiary.date")}
              <input
                name="date"
                type="date"
                required
                className="input w-full"
                defaultValue={moving.scheduled_on}
                disabled={task.pending}
              />
            </label>
            <ProfileFeedback {...task} />
            <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
              {t("suiteProfile.save")}
            </button>
          </form>
        </DialogShell>
      )}
    </>
  );
}
