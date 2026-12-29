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
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { isoMonday } from "@/lib/strength";
import { PlanEditor } from "./plan-editor";
import type { CycleView, ExerciseView, PlanView } from "./types";

export function PlansScreen() {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const [archived, setArchived] = useState(false);
  const [editor, setEditor] = useState<{ plan: PlanView | null }>();
  const [starting, setStarting] = useState<PlanView>();
  const plans = useDayResource<PlanView[]>(`/api/v1/plans?archived=${archived}`);
  const templates =
    useDayResource<Array<{ key: string; name: string; description: string }>>(
      "/api/v1/plan-templates",
    );
  const cycles = useDayResource<CycleView[]>("/api/v1/cycles");
  const exercises = useDayResource<ExerciseView[]>("/api/v1/exercises?archived=true");
  const calendar = useDayResource<{ today: string }>("/api/v1/calendar");
  const active = cycles.data?.some(({ status }) => status === "active");

  function apply(path: string, method: string, value?: unknown) {
    void task.run(async () => {
      await profileMutation(path, method, value);
      setStarting(undefined);
      plans.reload();
      cycles.reload();
    });
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!starting) return;
    const form = new FormData(event.currentTarget);
    apply("/api/v1/cycles", "POST", {
      plan_id: starting.id,
      name: form.get("name"),
      start_date: form.get("date"),
      weeks: Number(form.get("weeks")),
    });
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Link href="/workouts" className="btn btn-outline">
          {t("strength.title")}
        </Link>
        <Link href="/workouts/exercises" className="btn btn-outline">
          {t("strength.exercises")}
        </Link>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!exercises.data || task.pending}
          onClick={() => setEditor({ plan: null })}
        >
          {t("strength.newPlan")}
        </button>
      </div>
      {!starting && <ProfileFeedback {...task} />}
      {exercises.failed && <WaitForData {...exercises} />}
      <ProfileSection title={t("strength.plans")}>
        <label className="label self-start text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={archived}
            onChange={(event) => setArchived(event.target.checked)}
          />
          {t("strength.archived")}
        </label>
        {plans.failed || !plans.data ? (
          <WaitForData {...plans} />
        ) : plans.data.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("strength.emptyPlans")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {plans.data.map((plan) => (
              <li key={plan.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-medium">{plan.name}</span>
                  {plan.description && (
                    <p className="text-sm text-base-content/65">{plan.description}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {!plan.is_archived && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={active || !cycles.data || !calendar.data || task.pending}
                      onClick={() => {
                        task.setError(null);
                        setStarting(plan);
                      }}
                    >
                      {t("strength.startCycle")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={task.pending || !exercises.data}
                    onClick={() =>
                      void task.run(async () => {
                        setEditor({
                          plan: await profileRequest<PlanView>(`/api/v1/plans/${plan.id}`),
                        });
                      })
                    }
                  >
                    {t("common.edit")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={task.pending}
                    onClick={() =>
                      apply(`/api/v1/plans/${plan.id}`, "PATCH", { is_archived: !plan.is_archived })
                    }
                  >
                    {t(plan.is_archived ? "strength.restore" : "strength.archive")}
                  </button>
                  {plan.is_archived && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-error"
                      disabled={task.pending}
                      onClick={async () => {
                        if (
                          await confirm({
                            description: t("strength.deletePlan", { name: plan.name }),
                            danger: true,
                          })
                        )
                          apply(`/api/v1/plans/${plan.id}`, "DELETE");
                      }}
                    >
                      {t("common.delete")}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
      <ProfileSection title={t("strength.cycles")}>
        {cycles.failed || !cycles.data ? (
          <WaitForData {...cycles} />
        ) : cycles.data.length === 0 ? (
          <p className="text-sm text-base-content/65">{t("strength.emptyCycles")}</p>
        ) : (
          <ul className="divide-y divide-base-300">
            {cycles.data.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-medium">{row.name}</span>
                  <p className="text-sm text-base-content/65">
                    {row.start_date} · {t("strength.weeksValue", { count: row.weeks })} ·{" "}
                    {t(`strength.status.${row.status}`)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {row.status === "active" &&
                    (["completed", "abandoned"] as const).map((status) => (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={task.pending}
                        key={status}
                        onClick={async () => {
                          if (
                            await confirm({
                              description: t(`strength.endCycle.${status}`, { name: row.name }),
                            })
                          )
                            apply(`/api/v1/cycles/${row.id}`, "PATCH", { status });
                        }}
                      >
                        {t(
                          status === "completed" ? "strength.finishCycle" : "strength.abandonCycle",
                        )}
                      </button>
                    ))}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-error"
                    disabled={task.pending}
                    onClick={async () => {
                      if (
                        await confirm({
                          description: t("strength.deleteCycle", { name: row.name }),
                          danger: true,
                        })
                      )
                        apply(`/api/v1/cycles/${row.id}`, "DELETE");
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
      <ProfileSection title={t("strength.templates")}>
        {templates.failed || !templates.data ? (
          <WaitForData {...templates} />
        ) : (
          <ul className="divide-y divide-base-300">
            {templates.data.map((template) => (
              <li
                key={template.key}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div>
                  <span className="font-medium">{template.name}</span>
                  <p className="text-sm text-base-content/65">{template.description}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={task.pending}
                  onClick={() => {
                    setArchived(false);
                    apply(`/api/v1/plan-templates/${template.key}/use`, "POST");
                  }}
                >
                  {t("strength.useTemplate")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </ProfileSection>
      {editor && exercises.data && (
        <PlanEditor
          plan={editor.plan}
          exercises={exercises.data}
          onClose={() => setEditor(undefined)}
          onSave={() => {
            setEditor(undefined);
            plans.reload();
          }}
        />
      )}
      {starting && calendar.data && (
        <DialogShell
          title={t("strength.startCycle")}
          closeLabel={t("common.close")}
          onClose={() => {
            if (!task.pending) setStarting(undefined);
          }}
        >
          <form className="flex flex-col gap-3" onSubmit={start}>
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.name")}
              <input
                name="name"
                className="input w-full"
                required
                maxLength={160}
                defaultValue={starting.name}
                disabled={task.pending}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("strength.cycleDate")}
              <input
                name="date"
                className="input w-full"
                type="date"
                required
                defaultValue={isoMonday(calendar.data.today)}
                disabled={task.pending}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("strength.weeks")}
              <input
                name="weeks"
                className="input w-full"
                type="number"
                min={4}
                max={12}
                required
                defaultValue={6}
                disabled={task.pending}
              />
            </label>
            <ProfileFeedback {...task} />
            <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
              {t("strength.startCycle")}
            </button>
          </form>
        </DialogShell>
      )}
    </>
  );
}
