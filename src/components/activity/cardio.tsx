"use client";

import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { DayField, useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { activityKinds, decodeRoute } from "@/lib/activity";

type Activity = {
  id: number;
  kind: string;
  performed_on: string;
  duration_min: number;
  distance_km: number | null;
  avg_hr: number | null;
  calories: number | null;
  route_polyline: string | null;
  note: string | null;
};
type Summary = {
  today: string;
  activity: Activity[];
  days: Array<{ date: string; steps: number | null }>;
};

function RoutePreview({ polyline }: { polyline: string }) {
  const t = useT();
  const route = decodeRoute(polyline);
  if (!route.length) return null;
  const minLat = Math.min(...route.map(({ lat }) => lat));
  const minLon = Math.min(...route.map(({ lon }) => lon));
  const width = Math.max(...route.map(({ lon }) => lon)) - minLon;
  const height = Math.max(...route.map(({ lat }) => lat)) - minLat;
  const scale = 200 / (Math.max(width, height) || 1);
  const line = route
    .map(({ lat, lon }) => `${10 + (lon - minLon) * scale},${210 - (lat - minLat) * scale}`)
    .join(" ");
  return (
    <svg
      viewBox="0 0 220 220"
      role="img"
      aria-label={t("activity.route")}
      className="h-40 w-full rounded-box bg-base-200 text-primary"
    >
      <polyline
        points={line}
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export function CardioScreen() {
  const t = useT();
  const task = useProfileTask();
  const confirm = useConfirm();
  const [picked, setPicked] = useState("");
  const [editor, setEditor] = useState<{ activity?: Activity }>();
  const summary = useDayResource<Summary>("/api/v1/activity/summary");
  const goals =
    useDayResource<Array<{ metric?: string; target_value: number; status: string }>>(
      "/api/v1/goals",
    );
  const date = picked || summary.data?.today;
  const currentSteps = summary.data?.days.find((row) => row.date === date)?.steps;
  const goal = goals.data?.find(
    (row) => row.metric === "steps_per_day" && row.status === "active",
  )?.target_value;

  function saveSteps(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void task.run(async () => {
      await profileMutation(`/api/v1/steps/${date}`, "PUT", { steps: Number(form.get("steps")) });
      summary.reload();
    }, t("suiteProfile.saved"));
  }

  function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = editor?.activity?.id;
    const number = (key: string) => (form.get(key) ? Number(form.get(key)) : null);
    void task.run(async () => {
      await profileMutation(
        id ? `/api/v1/activity/${id}` : "/api/v1/activity",
        id ? "PATCH" : "POST",
        {
          kind: form.get("kind"),
          performed_on: form.get("date"),
          duration_min: number("duration"),
          distance_km: number("distance"),
          avg_hr: number("pulse"),
          calories: number("calories"),
          note: form.get("note") || null,
        },
      );
      setEditor(undefined);
      summary.reload();
    });
  }

  if (!date) return <WaitForData {...summary} />;
  return (
    <>
      {!editor && <ProfileFeedback {...task} />}
      <ProfileSection title={t("activity.steps")}>
        <DayField date={date} onChange={setPicked} />
        {goal !== undefined && (
          <p className="text-sm">
            {t("activity.goal", { steps: currentSteps ?? 0, target: goal })}
          </p>
        )}
        <form
          key={`${date}:${currentSteps}`}
          className="flex flex-wrap items-end gap-2"
          onSubmit={saveSteps}
        >
          <label className="flex flex-col gap-1 text-sm">
            {t("activity.stepsCount")}
            <input
              name="steps"
              type="number"
              min={0}
              max={250000}
              required
              className="input w-full"
              defaultValue={currentSteps ?? ""}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={task.pending}>
            {t("suiteProfile.save")}
          </button>
        </form>
      </ProfileSection>
      <ProfileSection title={t("activity.log")}>
        <button
          type="button"
          className="btn btn-primary btn-sm self-start"
          disabled={task.pending}
          onClick={() => {
            task.setError(null);
            setEditor({});
          }}
        >
          {t("activity.add")}
        </button>
        {summary.failed || !summary.data ? (
          <WaitForData {...summary} />
        ) : summary.data.activity.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("activity.empty")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {summary.data.activity.map((row) => (
              <li key={row.id} className="space-y-2 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium">{t(`activity.kinds.${row.kind}`)}</span>
                    <p className="text-sm text-base-content/65">
                      {row.performed_on} · {t("activity.minutes", { count: row.duration_min })}
                      {row.distance_km === null
                        ? ""
                        : ` · ${t("activity.kilometers", { count: row.distance_km })}`}
                    </p>
                    {row.note && <p className="text-sm">{row.note}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={() => {
                        task.setError(null);
                        setEditor({ activity: row });
                      }}
                    >
                      {t("common.edit")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-error"
                      disabled={task.pending}
                      onClick={async () => {
                        if (await confirm({ description: t("activity.delete"), danger: true })) {
                          void task.run(async () => {
                            await profileMutation(`/api/v1/activity/${row.id}`, "DELETE");
                            summary.reload();
                          });
                        }
                      }}
                    >
                      {t("common.delete")}
                    </button>
                  </div>
                </div>
                {row.route_polyline && <RoutePreview polyline={row.route_polyline} />}
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
      {editor && (
        <DialogShell
          title={t(editor.activity ? "activity.edit" : "activity.add")}
          closeLabel={t("common.close")}
          onClose={() => {
            if (!task.pending) setEditor(undefined);
          }}
        >
          <form className="flex flex-col gap-3" onSubmit={saveActivity}>
            <fieldset className="grid gap-3 sm:grid-cols-2" disabled={task.pending}>
              <label className="flex flex-col gap-1 text-sm">
                {t("activity.kind")}
                <select
                  name="kind"
                  className="select w-full"
                  defaultValue={editor.activity?.kind ?? "walk"}
                >
                  {activityKinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {t(`activity.kinds.${kind}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("foodDiary.date")}
                <input
                  name="date"
                  type="date"
                  className="input w-full"
                  required
                  defaultValue={editor.activity?.performed_on ?? date}
                />
              </label>
              {(
                [
                  ["duration", "strength.duration", 1, 1440, 1, editor.activity?.duration_min],
                  ["distance", "activity.distance", 0, 9999.99, 0.01, editor.activity?.distance_km],
                  ["pulse", "activity.pulse", 30, 250, 1, editor.activity?.avg_hr],
                  ["calories", "activity.calories", 0, 20000, 1, editor.activity?.calories],
                ] as const
              ).map(([field, label, min, max, step, value]) => (
                <label key={field} className="flex flex-col gap-1 text-sm">
                  {t(label)}
                  <input
                    name={field}
                    className="input w-full"
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    required={field === "duration"}
                    defaultValue={value ?? ""}
                  />
                </label>
              ))}
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                {t("strength.workoutNote")}
                <textarea
                  name="note"
                  className="textarea w-full"
                  maxLength={4000}
                  defaultValue={editor.activity?.note ?? ""}
                />
              </label>
            </fieldset>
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
