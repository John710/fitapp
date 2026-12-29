"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { copyText } from "@/lib/clipboard";
import { familyMetrics, shareFields } from "@/lib/family";

type Goal = {
  id: number;
  title: string;
  metric: string;
  target: number;
  starts_on: string;
  ends_on: string;
};
type Group = {
  id: number;
  name: string;
  user_id: number;
  role: string;
  members: Array<{ id: number; name: string; role: string }>;
  goals: Goal[];
  shares: Record<(typeof shareFields)[number], boolean>;
};
type Progress = {
  from: string;
  to: string;
  goals: Array<Goal & { value: number }>;
  members: Array<
    Record<(typeof familyMetrics)[number], number | null> & {
      id: number;
      name: string;
      weight: number | null;
    }
  >;
};

export function FamilyGroup({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const confirm = useConfirm();
  const task = useProfileTask();
  const [code, setCode] = useState("");
  const [goal, setGoal] = useState<{ row?: Goal }>();
  const path = `/api/v1/family/groups/${id}`;
  const group = useDayResource<Group>(path);
  const progress = useDayResource<Progress>(`${path}/progress`);
  if (!group.data || group.failed) return <WaitForData {...group} />;
  const detail = group.data;
  const owner = detail.role === "owner";
  const totals = new Map(progress.data?.goals.map((row) => [row.id, row.value]));

  function apply(endpoint: string, method: string, body?: unknown, leave = false) {
    void task.run(async () => {
      await profileMutation(endpoint, method, body);
      if (leave) router.push("/family");
      else {
        setGoal(undefined);
        group.reload();
        progress.reload();
      }
    });
  }

  function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    apply(
      goal?.row ? `${path}/goals/${goal.row.id}` : `${path}/goals`,
      goal?.row ? "PATCH" : "POST",
      {
        title: form.get("title"),
        metric: form.get("metric"),
        target: Number(form.get("target")),
        starts_on: form.get("start"),
        ends_on: form.get("end"),
      },
    );
  }

  return (
    <>
      <Link href="/family" className="btn btn-outline btn-sm self-start">
        {t("family.title")}
      </Link>
      <h1 className="font-semibold font-serif text-2xl">{detail.name}</h1>
      {!goal && <ProfileFeedback {...task} />}
      <ProfileSection title={t("family.members")}>
        {owner && (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              apply(path, "PATCH", { name: new FormData(event.currentTarget).get("name") });
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.name")}
              <input
                className="input w-full"
                name="name"
                maxLength={120}
                required
                defaultValue={detail.name}
              />
            </label>
            <button type="submit" className="btn btn-outline self-end" disabled={task.pending}>
              {t("suiteProfile.save")}
            </button>
          </form>
        )}
        <ul className="divide-y divide-base-300">
          {detail.members.map((person) => (
            <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={person.id}>
              <div>
                {person.name}{" "}
                <span className="text-sm text-base-content/65">
                  {t(`family.roles.${person.role}`)}
                </span>
              </div>
              {owner && person.role !== "owner" && (
                <div className="flex flex-wrap gap-1">
                  {(["transfer", "remove"] as const).map((action) => (
                    <button
                      key={action}
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={async () => {
                        if (
                          await confirm({
                            description: t(`family.confirm.${action}`, { name: person.name }),
                            danger: true,
                          })
                        )
                          apply(path, "PATCH", { action, member_id: person.id });
                      }}
                    >
                      {t(`family.${action}`)}
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {owner && (
          <button
            type="button"
            className="btn btn-outline btn-sm self-start"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                const invite = await profileMutation<{ code: string }>(`${path}/invites`, "POST");
                setCode(invite.code);
              })
            }
          >
            {t("family.invite")}
          </button>
        )}
        {code && (
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all">{code}</code>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() =>
                void task.run(async () => {
                  await copyText(code);
                }, t("family.copied"))
              }
            >
              {t("family.copy")}
            </button>
          </div>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm self-start text-error"
          disabled={task.pending}
          onClick={async () => {
            if (
              await confirm({
                description: t(owner ? "family.confirm.delete" : "family.confirm.leave", {
                  name: detail.name,
                }),
                danger: true,
              })
            ) {
              apply(
                path,
                owner ? "DELETE" : "PATCH",
                owner ? undefined : { action: "leave" },
                true,
              );
            }
          }}
        >
          {t(owner ? "family.deleteGroup" : "family.leave")}
        </button>
      </ProfileSection>
      <ProfileSection title={t("family.sharing")} hint={t("family.privacy")}>
        <form
          className="flex flex-col gap-3"
          key={JSON.stringify(detail.shares)}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            apply(
              `${path}/shares`,
              "PUT",
              Object.fromEntries(shareFields.map((key) => [key, form.get(key) === "on"])),
            );
          }}
        >
          <fieldset className="grid gap-2 sm:grid-cols-2" disabled={task.pending}>
            {shareFields.map((key) => (
              <label className="label text-sm" key={key}>
                <input
                  name={key}
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  defaultChecked={detail.shares[key]}
                />
                {t(`family.flags.${key}`)}
              </label>
            ))}
          </fieldset>
          <button
            type="submit"
            className="btn btn-primary btn-sm self-start"
            disabled={task.pending}
          >
            {t("suiteProfile.save")}
          </button>
        </form>
      </ProfileSection>
      <ProfileSection title={t("family.progress")}>
        {!progress.data || progress.failed ? (
          <WaitForData {...progress} />
        ) : (
          <>
            <p className="text-sm text-base-content/65">
              {progress.data.from} — {progress.data.to}
            </p>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>{t("wellbeing.name")}</th>
                    {[...familyMetrics, "weight"].map((key) => (
                      <th key={key}>{t(`family.metrics.${key}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {progress.data.members.map((person) => (
                    <tr key={person.id}>
                      <th>{person.name}</th>
                      {[...familyMetrics, "weight" as const].map((key) => (
                        <td key={key}>
                          {person[key] === null ? "—" : t("reports.value", { value: person[key] })}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </ProfileSection>
      <ProfileSection title={t("family.goals")}>
        {owner && (
          <button
            type="button"
            className="btn btn-outline btn-sm self-start"
            disabled={task.pending}
            onClick={() => {
              task.setError(null);
              setGoal({});
            }}
          >
            {t("family.addGoal")}
          </button>
        )}
        <ul className="divide-y divide-base-300">
          {detail.goals.map((row) => (
            <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={row.id}>
              <div>
                <p className="font-medium">{row.title}</p>
                <p className="text-sm text-base-content/65">
                  {row.starts_on} — {row.ends_on} · {t(`family.metrics.${row.metric}`)} ·{" "}
                  {t("fitnessGoals.progress", {
                    current: totals.get(row.id) ?? 0,
                    target: row.target,
                  })}
                </p>
              </div>
              {owner && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={task.pending}
                    onClick={() => {
                      task.setError(null);
                      setGoal({ row });
                    }}
                  >
                    {t("common.edit")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={task.pending}
                    onClick={async () => {
                      if (
                        await confirm({
                          description: t("fitnessGoals.delete", { name: row.title }),
                        })
                      )
                        apply(`${path}/goals/${row.id}`, "DELETE");
                    }}
                  >
                    {t("strength.archive")}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </ProfileSection>
      {goal && (
        <DialogShell
          title={t(goal.row ? "common.edit" : "family.addGoal")}
          closeLabel={t("common.close")}
          onClose={() => {
            if (!task.pending) setGoal(undefined);
          }}
        >
          <form className="flex flex-col gap-3" onSubmit={saveGoal}>
            <fieldset className="flex flex-col gap-3" disabled={task.pending}>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.name")}
                <input
                  name="title"
                  className="input w-full"
                  required
                  maxLength={160}
                  defaultValue={goal.row?.title}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("strength.metric")}
                <select
                  name="metric"
                  className="select w-full"
                  defaultValue={goal.row?.metric ?? familyMetrics[0]}
                >
                  {familyMetrics.map((key) => (
                    <option key={key} value={key}>
                      {t(`family.metrics.${key}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("fitnessGoals.target")}
                <input
                  name="target"
                  type="number"
                  min={1}
                  max={250000000}
                  className="input w-full"
                  required
                  defaultValue={goal.row?.target}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("family.start")}
                <input
                  name="start"
                  type="date"
                  className="input w-full"
                  required
                  defaultValue={goal.row?.starts_on ?? progress.data?.from}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("family.end")}
                <input
                  name="end"
                  type="date"
                  className="input w-full"
                  required
                  defaultValue={goal.row?.ends_on ?? progress.data?.to}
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
