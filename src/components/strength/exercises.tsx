"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { exerciseEquipment, muscleGroups } from "@/data/exercises";
import { useT } from "@/i18n/client";
import { smoothChartPath } from "@/lib/chart-path";
import type { ExerciseView } from "./types";

export function ExerciseScreen() {
  const t = useT();
  const task = useProfileTask();
  const [exercise, setExercise] = useState<{ row?: ExerciseView }>();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [equipment, setEquipment] = useState("");
  const [archived, setArchived] = useState(false);
  const params = new URLSearchParams({ q, archived: String(archived) });
  if (group) params.set("group", group);
  if (equipment) params.set("equipment", equipment);
  const resource = useDayResource<ExerciseView[]>(`/api/v1/exercises?${params}`);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = exercise?.row?.id;
    void task.run(async () => {
      await profileMutation(
        id ? `/api/v1/exercises/${id}` : "/api/v1/exercises",
        id ? "PATCH" : "POST",
        {
          name: form.get("name"),
          muscle_group: form.get("group"),
          equipment: form.get("equipment"),
          instructions: form.get("instructions") || null,
        },
      );
      setExercise(undefined);
      resource.reload();
    });
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Link href="/workouts" className="btn btn-outline">
          {t("strength.title")}
        </Link>
        <Link href="/workouts/plans" className="btn btn-outline">
          {t("strength.plans")}
        </Link>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            task.setError(null);
            setExercise({});
          }}
        >
          {t("strength.newExercise")}
        </button>
      </div>
      {!exercise && <ProfileFeedback {...task} />}
      <ProfileSection title={t("strength.catalogue")}>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            {t("strength.search")}
            <input
              maxLength={100}
              type="search"
              className="input w-full"
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("strength.muscles")}
            <select
              className="select w-full"
              value={group}
              onChange={(event) => setGroup(event.target.value)}
            >
              <option value="">{t("strength.all")}</option>
              {muscleGroups.map((item) => (
                <option value={item} key={item}>
                  {t(`strength.groups.${item}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("strength.equipment")}
            <select
              className="select w-full"
              value={equipment}
              onChange={(event) => setEquipment(event.target.value)}
            >
              <option value="">{t("strength.all")}</option>
              {exerciseEquipment.map((item) => (
                <option value={item} key={item}>
                  {t(`strength.equipmentOptions.${item}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="label self-start text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={archived}
            onChange={(event) => setArchived(event.target.checked)}
          />
          {t("strength.showArchived")}
        </label>
        {resource.failed || !resource.data ? (
          <WaitForData {...resource} />
        ) : resource.data.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("strength.noExercises")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {resource.data.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                <div>
                  <Link
                    href={`/workouts/progress/${row.id}`}
                    className="link link-hover font-medium"
                  >
                    {row.name}
                  </Link>
                  <p className="text-sm text-base-content/65">
                    {t(`strength.groups.${row.muscle_group}`)} ·{" "}
                    {t(`strength.equipmentOptions.${row.equipment}`)}
                    {row.equipment_details.map(
                      (item) => ` · ${t(`strength.equipmentDetails.${item}`)}`,
                    )}
                  </p>
                </div>
                {row.custom && (
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={() => {
                        task.setError(null);
                        setExercise({ row });
                      }}
                    >
                      {t("common.edit")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await profileMutation(`/api/v1/exercises/${row.id}`, "PATCH", {
                            is_archived: !row.is_archived,
                          });
                          resource.reload();
                        })
                      }
                    >
                      {t(row.is_archived ? "strength.restore" : "strength.archive")}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
      {exercise && (
        <DialogShell
          title={t(exercise.row ? "strength.editExercise" : "strength.newExercise")}
          closeLabel={t("common.close")}
          onClose={() => {
            if (!task.pending) setExercise(undefined);
          }}
        >
          <form className="flex flex-col gap-3" onSubmit={save}>
            <fieldset className="flex flex-col gap-3" disabled={task.pending}>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.name")}
                <input
                  name="name"
                  className="input w-full"
                  required
                  maxLength={160}
                  defaultValue={exercise.row?.name}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("strength.muscles")}
                <select
                  name="group"
                  className="select w-full"
                  defaultValue={exercise.row?.muscle_group ?? "full_body"}
                >
                  {muscleGroups.map((item) => (
                    <option value={item} key={item}>
                      {t(`strength.groups.${item}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("strength.equipment")}
                <select
                  name="equipment"
                  className="select w-full"
                  defaultValue={exercise.row?.equipment ?? "bodyweight"}
                >
                  {exerciseEquipment.map((item) => (
                    <option value={item} key={item}>
                      {t(`strength.equipmentOptions.${item}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("strength.instructions")}
                <textarea
                  name="instructions"
                  className="textarea w-full"
                  maxLength={4000}
                  defaultValue={exercise.row?.instructions ?? ""}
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

const metrics = ["max_weight", "e1rm", "session_volume"] as const;
type Metric = (typeof metrics)[number];
type HistoryRow = Record<Metric, number> & { session_id: number; date: string; name: string };
type Progress = {
  exercise: ExerciseView;
  history: HistoryRow[];
  records: Array<{ id: number; kind: Metric; value: number; achieved_on: string }>;
};

export function ExerciseProgress({ id }: { id: string }) {
  const t = useT();
  const [metric, setMetric] = useState<Metric>("max_weight");
  const resource = useDayResource<Progress>(`/api/v1/progress/exercises/${encodeURIComponent(id)}`);
  if (!resource.data) return <WaitForData {...resource} />;
  const { exercise, history, records } = resource.data;
  const chronological = history.toReversed();
  const high = Math.max(1, ...chronological.map((row) => row[metric]));
  const points = chronological.map((row, index) => ({
    x: 12 + (index * 296) / Math.max(1, chronological.length - 1),
    y: 108 - (row[metric] * 96) / high,
  }));

  return (
    <>
      <Link href="/workouts/exercises" className="btn btn-outline self-start">
        {t("strength.exercises")}
      </Link>
      <h1 className="font-semibold font-serif text-2xl">{exercise.name}</h1>
      <ProfileSection title={t("strength.instructions")}>
        {exercise.instructions && <p className="text-sm">{exercise.instructions}</p>}
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium">{t("strength.muscles")}</dt>
            <dd>{t(`strength.groups.${exercise.muscle_group}`)}</dd>
          </div>
          {exercise.secondary_muscles.length > 0 && (
            <div>
              <dt className="font-medium">{t("strength.secondaryMuscles")}</dt>
              <dd>
                {exercise.secondary_muscles.map((item) => t(`strength.groups.${item}`)).join(", ")}
              </dd>
            </div>
          )}
          <div>
            <dt className="font-medium">{t("strength.equipment")}</dt>
            <dd>
              {[
                t(`strength.equipmentOptions.${exercise.equipment}`),
                ...exercise.equipment_details.map((item) => t(`strength.equipmentDetails.${item}`)),
              ].join(", ")}
            </dd>
          </div>
        </dl>
        {exercise.movekit_slug && (
          <p className="text-xs text-base-content/65">
            {t("strength.exerciseDataSource")}{" "}
            <a className="link" href={`https://movekit.com/exercises/${exercise.movekit_slug}`}>
              MoveKit
            </a>{" "}
            ·{" "}
            <a className="link" href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </a>
          </p>
        )}
      </ProfileSection>
      <ProfileSection title={t("strength.progress")}>
        {history.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("strength.emptyHistory")}</p>
        ) : (
          <>
            <label className="flex flex-col gap-1 self-start text-sm">
              {t("strength.metric")}
              <select
                className="select"
                value={metric}
                onChange={(event) => setMetric(event.target.value as Metric)}
              >
                {metrics.map((item) => (
                  <option key={item} value={item}>
                    {t(`strength.metrics.${item}`)}
                  </option>
                ))}
              </select>
            </label>
            <svg
              viewBox="0 0 320 120"
              className="max-h-52 w-full text-primary"
              role="img"
              aria-label={t(`strength.metrics.${metric}`)}
            >
              <path d="M12 108H308" fill="none" stroke="currentColor" opacity=".3" />
              <path d={smoothChartPath(points)} stroke="currentColor" fill="none" strokeWidth="2" />
              {points.length === 1 && (
                <circle cx={points[0].x} cy={points[0].y} r="3" fill="currentColor" />
              )}
            </svg>
            <ul className="divide-y divide-base-300">
              {history.map((row) => (
                <li className="flex justify-between gap-2 py-2 text-sm" key={row.session_id}>
                  <span>
                    {row.date} · {row.name}
                  </span>
                  <span>{t("strength.volumeValue", { weight: row[metric] })}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </ProfileSection>
      {records.length > 0 && (
        <ProfileSection title={t("strength.records")}>
          <ul className="divide-y divide-base-300">
            {records.map((record) => (
              <li className="flex justify-between gap-2 py-2 text-sm" key={record.id}>
                <span>
                  {record.achieved_on} · {t(`strength.metrics.${record.kind}`)}
                </span>
                <span>{t("strength.volumeValue", { weight: record.value })}</span>
              </li>
            ))}
          </ul>
        </ProfileSection>
      )}
    </>
  );
}
