"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useI18n, useT } from "@/i18n/client";
import {
  goalDirections,
  macroPresetsList,
  maxTargetAmount,
  type NutritionTarget,
  type NutritionTargetHistory,
  type TargetPreview,
  type TargetValues,
} from "@/lib/nutrition-targets";

const endpoint = "/api/v1/nutrition-targets";
const valueFields = ["kcal", "protein_g", "carbs_g", "fat_g"] as const;
const macroShares = ["protein", "carbs", "fat"] as const;

export function NutritionTargetsSettings() {
  const t = useT();
  const [data, setData] = useState<NutritionTargetHistory>();
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the retry counter starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    void profileRequest<NutritionTargetHistory>(endpoint, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [revision]);

  if (!data) {
    return failed ? (
      <div className="flex items-center gap-3">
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
      <div role="status" aria-label={t("suiteProfile.loading")} className="skeleton h-32 w-full" />
    );
  }

  function recordTarget(saved: NutritionTarget) {
    setData((current) => {
      if (!current) return current;
      const history = [
        ...current.history.filter((entry) => entry.effective_from !== saved.effective_from),
        saved,
      ]
        .sort((a, b) => b.effective_from.localeCompare(a.effective_from))
        .slice(0, 30);
      const applies =
        saved.effective_from <= current.today &&
        (!current.current || saved.effective_from >= current.current.effective_from);
      return { ...current, history, current: applies ? saved : current.current };
    });
  }

  return (
    <>
      <ManualTargets data={data} onSave={recordTarget} />
      <CalculatedTargets data={data} onSave={recordTarget} />
      <TargetHistory data={data} />
    </>
  );
}

function targetMetadata(form: FormData) {
  const fiber = form.get("fiber_g");
  return {
    effective_from: String(form.get("effective_from")),
    fiber_g: fiber ? Number(fiber) : null,
  };
}

function TargetMetadata({ today, fiber }: { today: string; fiber?: number | null }) {
  const t = useT();
  return (
    <>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">{t("nutritionTargets.effectiveFrom")}</span>
        <input
          type="date"
          name="effective_from"
          className="input w-full"
          defaultValue={today}
          min="1000-01-01"
          required
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">{t("nutritionTargets.fiber_g")}</span>
        <input
          type="number"
          name="fiber_g"
          className="input w-full"
          defaultValue={fiber ?? ""}
          min={0}
          max={maxTargetAmount}
          step={0.1}
        />
      </label>
    </>
  );
}

interface TargetFormProps {
  data: NutritionTargetHistory;
  onSave: (target: NutritionTarget) => void;
}

function ManualTargets({ data, onSave }: TargetFormProps) {
  const t = useT();
  const task = useProfileTask();
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void task.run(async () => {
      const saved = await profileMutation<NutritionTarget>(endpoint, "PUT", {
        source: "manual",
        ...targetMetadata(form),
        kcal: Number(form.get("kcal")),
        protein_g: Number(form.get("protein_g")),
        carbs_g: Number(form.get("carbs_g")),
        fat_g: Number(form.get("fat_g")),
      });
      onSave(saved);
    }, t("suiteProfile.saved"));
  }

  return (
    <ProfileSection title={t("nutritionTargets.manual")} hint={t("nutritionTargets.dateHint")}>
      <form className="flex flex-col gap-4" onSubmit={save}>
        <fieldset disabled={task.pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
          {valueFields.map((field) => (
            <label key={field} className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">{t(`nutritionTargets.${field}`)}</span>
              <input
                required
                name={field}
                type="number"
                className="input w-full"
                defaultValue={data.current?.[field] ?? ""}
                min={field === "kcal" ? 0.1 : 0}
                max={maxTargetAmount}
                step={0.1}
              />
            </label>
          ))}
          <TargetMetadata today={data.today} fiber={data.current?.fiber_g} />
        </fieldset>
        <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
          {t("suiteProfile.save")}
        </button>
        <ProfileFeedback {...task} reveal />
      </form>
    </ProfileSection>
  );
}

function CalculatorForm({
  pending,
  latestWeight,
  onEdit,
  onPreview,
}: {
  pending: boolean;
  latestWeight: number | null;
  onEdit: () => void;
  onPreview: (input: Record<string, unknown>) => void;
}) {
  const t = useT();
  const [direction, setDirection] = useState("maintain");
  const [preset, setPreset] = useState("balanced");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const weight = form.get("weight_kg");
    onPreview({
      direction,
      preset,
      weight_kg: weight ? Number(weight) : undefined,
      rate_kg_per_week: direction === "maintain" ? undefined : Number(form.get("rate")),
      shares:
        preset === "custom"
          ? Object.fromEntries(macroShares.map((macro) => [macro, Number(form.get(macro))]))
          : undefined,
    });
  }
  return (
    <form className="flex flex-col gap-4" onSubmit={submit} onChange={onEdit}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("nutritionTargets.weight")}</span>
          <input
            type="number"
            name="weight_kg"
            className="input w-full"
            min={20}
            max={500}
            step={0.01}
            required={latestWeight === null}
            placeholder={latestWeight?.toString()}
          />
          {latestWeight !== null && (
            <span className="text-base-content/60">
              {t("nutritionTargets.weightFallback", { weight: latestWeight })}
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("nutritionTargets.direction")}</span>
          <select
            className="select w-full"
            value={direction}
            onChange={(event) => setDirection(event.target.value)}
          >
            {goalDirections.map((option) => (
              <option key={option} value={option}>
                {t(`nutritionTargets.directions.${option}`)}
              </option>
            ))}
          </select>
        </label>
        {direction !== "maintain" && (
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">{t("nutritionTargets.rate")}</span>
            <input
              type="number"
              name="rate"
              className="input w-full"
              min={0.1}
              max={1}
              step={0.1}
              defaultValue={0.2}
              required
            />
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("nutritionTargets.preset")}</span>
          <select
            className="select w-full"
            value={preset}
            onChange={(event) => setPreset(event.target.value)}
          >
            {macroPresetsList.map((option) => (
              <option key={option} value={option}>
                {t(`nutritionTargets.presets.${option}`)}
              </option>
            ))}
          </select>
        </label>
        {preset === "custom" && (
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
            {macroShares.map((macro) => (
              <label key={macro} className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">{t(`nutritionTargets.share.${macro}`)}</span>
                <input
                  required
                  name={macro}
                  type="number"
                  className="input w-full"
                  min={0}
                  max={100}
                  step={1}
                />
              </label>
            ))}
            <p className="text-base-content/60 text-sm sm:col-span-3">
              {t("nutritionTargets.shareHint")}
            </p>
          </div>
        )}
      </fieldset>
      <button type="submit" className="btn btn-outline self-start" disabled={pending}>
        {t("nutritionTargets.preview")}
      </button>
    </form>
  );
}

function CalculatedTargets({ data, onSave }: TargetFormProps) {
  const t = useT();
  const task = useProfileTask();
  const [draft, setDraft] = useState<{
    input: Record<string, unknown>;
    preview: TargetPreview;
  } | null>(null);

  const previewForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!draft) return;
    previewForm.current?.scrollIntoView({ block: "start" });
    previewForm.current?.focus({ preventScroll: true });
  }, [draft]);

  function preview(input: Record<string, unknown>) {
    void task.run(async () => {
      setDraft(null);
      const result = await profileMutation<TargetPreview>(`${endpoint}/calculate`, "POST", input);
      setDraft({ input, preview: result });
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const metadata = targetMetadata(new FormData(event.currentTarget));
    void task.run(async () => {
      const saved = await profileMutation<NutritionTarget>(endpoint, "PUT", {
        ...metadata,
        source: "calculated",
        calculation: draft.input,
        expected: draft.preview.values,
      });
      onSave(saved);
      setDraft(null);
    }, t("suiteProfile.saved"));
  }

  return (
    <ProfileSection
      title={t("nutritionTargets.calculated")}
      hint={t("nutritionTargets.calculatorHint")}
    >
      <Link href="/settings/profile" className="link self-start text-sm">
        {t("settings.profile_link")}
      </Link>
      <CalculatorForm
        pending={task.pending}
        latestWeight={data.latest_weight_kg}
        onEdit={() => setDraft(null)}
        onPreview={preview}
      />
      {draft && (
        <form
          ref={previewForm}
          tabIndex={-1}
          className="flex scroll-my-24 flex-col gap-4 border-base-300 border-t pt-4"
          onSubmit={save}
        >
          <div role="status">
            <TargetSummary values={draft.preview.values} />
            {draft.preview.floor_applied && (
              <p className="mt-2 text-sm">{t("nutritionTargets.floorApplied")}</p>
            )}
          </div>
          <fieldset disabled={task.pending} className="grid gap-4 sm:grid-cols-2">
            <TargetMetadata today={data.today} fiber={data.current?.fiber_g} />
          </fieldset>
          <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
            {t("nutritionTargets.savePreview")}
          </button>
        </form>
      )}
      <ProfileFeedback {...task} reveal />
    </ProfileSection>
  );
}

function TargetSummary({ values }: { values: TargetValues }) {
  const { locale, t } = useI18n();
  const format = new Intl.NumberFormat(locale);
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {valueFields.map((field) => (
        <div key={field}>
          <dt className="text-base-content/70 text-sm">{t(`nutritionTargets.${field}`)}</dt>
          <dd className="font-semibold tabular-nums">{format.format(values[field])}</dd>
        </div>
      ))}
    </dl>
  );
}

function TargetHistory({ data }: { data: NutritionTargetHistory }) {
  const { locale, t } = useI18n();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  return (
    <ProfileSection title={t("nutritionTargets.history")}>
      {!data.current && (
        <p className="text-base-content/70 text-sm">{t("nutritionTargets.noCurrent")}</p>
      )}
      {data.history.length > 0 && (
        <ul className="divide-y divide-base-300">
          {data.history.map((target) => (
            <li key={target.effective_from} className="flex flex-col gap-2 py-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <time dateTime={target.effective_from} className="font-medium">
                  {date.format(new Date(target.effective_from))}
                </time>
                <span className="text-base-content/70 text-sm">
                  {t(`nutritionTargets.${target.source}`)}
                </span>
                {data.current?.effective_from === target.effective_from && (
                  <span className="badge badge-sm">{t("nutritionTargets.active")}</span>
                )}
              </div>
              <TargetSummary values={target} />
              {target.fiber_g !== null && (
                <p className="text-sm">
                  {t("nutritionTargets.fiber_g")}:{" "}
                  {new Intl.NumberFormat(locale).format(target.fiber_g)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );
}
