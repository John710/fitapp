"use client";

import { Droplet, Dumbbell, Moon, Scale, Utensils } from "lucide-react";
import Link from "next/link";
import { createContext, type FormEvent, type ReactNode, useContext, useState } from "react";
import { FoodEntryDialog } from "@/components/diary/food-entry-dialog";
import { ProfileFeedback, profileMutation, useProfileTask } from "@/components/profile/profile-ui";
import type { ExerciseView, ScheduledDetail, WorkoutDetail } from "@/components/strength/types";
import { WorkoutEditor } from "@/components/strength/workout-editor";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { RecordSource } from "@/components/wellbeing/record-source";
import { useT } from "@/i18n/client";
import type { FoodDiaryDay, MealSlot } from "@/lib/food-diary";

export type QuickAction =
  | { kind: "menu" }
  | { kind: "food" | "weight" | "water" | "sleep"; date?: string }
  | { kind: "workout"; date?: string; scheduledId?: number; repeatId?: number };
type Action = Exclude<QuickAction, { kind: "menu" }>;

const LogContext = createContext<{
  open: (action: QuickAction) => void;
  revision: number;
} | null>(null);

export function useQuickLog() {
  const context = useContext(LogContext);
  if (!context) throw new Error("QuickLogProvider is missing");
  return context;
}

export function useQuickLogRevision() {
  return useContext(LogContext)?.revision ?? 0;
}

export function QuickLogProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [action, open] = useState<QuickAction | null>(null);
  const [revision, advance] = useState(0);
  const close = () => open(null);
  const saved = () => {
    advance((value) => value + 1);
    close();
  };
  const choices = [
    { kind: "food", label: t("experience.logFood"), icon: Utensils },
    { kind: "water", label: t("wellbeing.water"), icon: Droplet },
    { kind: "weight", label: t("weightLog.weighIn"), icon: Scale },
    { kind: "sleep", label: t("experience.logSleep"), icon: Moon },
    { kind: "workout", label: t("strength.logWorkout"), icon: Dumbbell },
  ] as const;

  return (
    <LogContext.Provider value={{ open, revision }}>
      {children}
      {action?.kind === "menu" ? (
        <DialogShell
          title={t("experience.addEntry")}
          closeLabel={t("common.close")}
          onClose={close}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {choices.map(({ kind, label, icon: Icon }) => (
              <button
                type="button"
                key={kind}
                className="btn btn-outline justify-start"
                onClick={() => open({ kind })}
              >
                <Icon className="size-4" aria-hidden /> {label}
              </button>
            ))}
          </div>
        </DialogShell>
      ) : action ? (
        <QuickDialog key={JSON.stringify(action)} action={action} onClose={close} onSave={saved} />
      ) : null}
    </LogContext.Provider>
  );
}

function QuickDialog({
  action,
  onClose,
  onSave,
}: {
  action: Action;
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useT();
  const dateResource = useDayResource<{ date: string; meal: MealSlot; mode: FoodDiaryDay["mode"] }>(
    action.kind === "food" && action.date
      ? `/api/v1/today/date?date=${encodeURIComponent(action.date)}`
      : action.date
        ? null
        : "/api/v1/today/date",
  );
  const date = action.date ?? dateResource.data?.date;
  if (!date || (action.kind === "food" && !dateResource.data)) {
    return (
      <DialogShell
        title={t("experience.addEntry")}
        closeLabel={t("common.close")}
        onClose={onClose}
      >
        <WaitForData {...dateResource} />
      </DialogShell>
    );
  }
  if (action.kind === "food") {
    if (dateResource.data && dateResource.data.mode !== "normal") {
      return (
        <DialogShell
          title={t("experience.logFood")}
          closeLabel={t("common.close")}
          onClose={onClose}
        >
          <p>{t(`foodDiary.modeHints.${dateResource.data.mode}`)}</p>
          <Link
            className="btn btn-primary self-start"
            href={`/diary?date=${date}`}
            onClick={onClose}
          >
            {t("foodDiary.openDiary")}
          </Link>
        </DialogShell>
      );
    }
    return (
      <FoodEntryDialog
        date={date}
        meal={dateResource.data?.meal ?? "breakfast"}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }
  if (action.kind === "workout") {
    return (
      <QuickWorkout
        date={date}
        scheduledId={action.scheduledId}
        repeatId={action.repeatId}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }
  return <MeasurementDialog kind={action.kind} date={date} onClose={onClose} onSave={onSave} />;
}

function QuickWorkout({
  date,
  scheduledId,
  repeatId,
  onClose,
  onSave,
}: {
  date: string;
  scheduledId?: number;
  repeatId?: number;
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useT();
  const exercises = useDayResource<ExerciseView[]>("/api/v1/exercises?archived=true");
  const schedule = useDayResource<ScheduledDetail>(
    scheduledId ? `/api/v1/scheduled-workouts/${scheduledId}` : null,
  );
  const repeat = useDayResource<WorkoutDetail>(repeatId ? `/api/v1/workouts/${repeatId}` : null);
  const pending = [
    exercises,
    ...(scheduledId ? [schedule] : []),
    ...(repeatId ? [repeat] : []),
  ].find((resource) => resource.failed || !resource.data);
  if (pending || !exercises.data) {
    return (
      <DialogShell
        title={t("strength.logWorkout")}
        closeLabel={t("common.close")}
        onClose={onClose}
      >
        <WaitForData {...(pending ?? exercises)} />
      </DialogShell>
    );
  }
  return (
    <WorkoutEditor
      exercises={exercises.data}
      today={date}
      scheduled={schedule.data}
      repeat={repeat.data}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

type SleepPreview = { duration_min: number; source: string; updated_at: string };
const measurements = {
  weight: { title: "weightLog.weighIn", unit: "weightLog.kg", min: 20, max: 500, step: 0.1 },
  water: { title: "wellbeing.water", unit: "wellbeing.waterAmount", min: 1, max: 5000, step: 1 },
  sleep: { title: "experience.logSleep", unit: "wellbeing.duration", min: 1, max: 1440, step: 1 },
} as const;

function MeasurementDialog({
  kind,
  date,
  onClose,
  onSave,
}: {
  kind: keyof typeof measurements;
  date: string;
  onClose: () => void;
  onSave: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  const sleep = useDayResource<SleepPreview | null>(
    kind === "sleep" ? `/api/v1/sleep/${date}` : null,
  );
  const spec = measurements[kind];
  const requestId = useState(() => crypto.randomUUID())[0];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(new FormData(event.currentTarget).get("value"));
    void task.run(async () => {
      if (kind === "weight")
        await profileMutation(`/api/v1/weight/${date}`, "PUT", {
          weight_kg: value,
          preserve_note: true,
        });
      if (kind === "water")
        await profileMutation("/api/v1/water", "POST", {
          logged_on: date,
          amount_ml: value,
          request_id: requestId,
        });
      if (kind === "sleep") {
        try {
          await profileMutation(`/api/v1/sleep/${date}`, "POST", { duration_min: value });
        } catch (error) {
          sleep.reload();
          throw error;
        }
      }
      onSave();
    });
  }

  return (
    <DialogShell
      title={t(spec.title)}
      closeLabel={t("common.close")}
      onClose={() => !task.pending && onClose()}
    >
      {kind === "sleep" && (sleep.failed || sleep.data === undefined) ? (
        <WaitForData {...sleep} />
      ) : sleep.data ? (
        <div className="flex flex-col items-start gap-3">
          <p>{t("wellbeing.sleepTotal", { minutes: sleep.data.duration_min })}</p>
          <RecordSource source={sleep.data.source} updatedAt={sleep.data.updated_at} />
          <Link className="btn btn-primary" href={`/wellbeing?date=${date}`} onClick={onClose}>
            {t("experience.reviewSleep")}
          </Link>
        </div>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <label className="flex flex-col gap-1 text-sm">
            {t(spec.unit)}
            <input
              name="value"
              className="input w-full"
              type="number"
              inputMode={kind === "weight" ? "decimal" : "numeric"}
              min={spec.min}
              max={spec.max}
              step={spec.step}
              defaultValue={kind === "water" ? 250 : undefined}
              required
            />
          </label>
          <ProfileFeedback {...task} />
          <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
            {t("suiteProfile.save")}
          </button>
        </form>
      )}
    </DialogShell>
  );
}
