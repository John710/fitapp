"use client";

import { useState } from "react";
import { ProfileSection } from "@/components/profile/profile-ui";
import { useT } from "@/i18n/client";
import { readMiFitness } from "@/lib/mi-fitness";

type Preview = Awaited<ReturnType<typeof readMiFitness>>;
const endpoint = "/api/v1/integrations/mi-fitness";

export function MiFitnessImport({ onImported }: { onImported: () => void }) {
  const t = useT();
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [state, setState] = useState<"idle" | "busy" | "failed" | "saved">("idle");
  const conflicts = preview?.choices.filter(({ candidates }) => candidates.length > 1) ?? [];
  const busy = state === "busy";

  const prepare = async () => {
    setState("busy");
    try {
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error();
      const { timezone } = (await response.json()) as { timezone: string };
      setSelection({});
      setPreview(await readMiFitness(files, timezone));
      setState("idle");
    } catch {
      setState("failed");
    }
  };

  const save = async () => {
    if (!preview) return;
    setState("busy");
    try {
      const readings = preview.choices.map(({ date, metric, candidates }) => ({
        date,
        metric,
        value: candidates[selection[`${date}:${metric}`] ?? 0].value,
      }));
      const count = Math.max(
        Math.ceil(readings.length / 300),
        Math.ceil(preview.activities.length / 80),
      );
      for (let index = 0; index < count; index++) {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            readings: readings.slice(index * 300, index * 300 + 300),
            activities: preview.activities.slice(index * 80, index * 80 + 80),
          }),
        });
        if (!response.ok) throw new Error();
      }
      setFiles([]);
      setPreview(undefined);
      setState("saved");
      onImported();
    } catch {
      setState("failed");
    }
  };

  return (
    <ProfileSection title={t("miFitness.title")} hint={t("miFitness.hint")}>
      <label className="form-control gap-2">
        <span className="text-sm">{t("miFitness.files")}</span>
        <input
          type="file"
          accept=".csv,text/csv"
          multiple
          disabled={busy}
          className="file-input file-input-bordered w-full"
          onChange={(event) => {
            const added = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (!added.length) return;
            if (
              added.length + files.length > 20 ||
              added.some((file) => file.size > 64 * 1024 * 1024)
            ) {
              setState("failed");
              return;
            }
            setFiles([...files, ...added]);
            setPreview(undefined);
            setState("idle");
          }}
        />
      </label>
      {files.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            onClick={prepare}
          >
            {t("miFitness.preview")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() => {
              setFiles([]);
              setPreview(undefined);
              setState("idle");
            }}
          >
            {t("miFitness.clear")}
          </button>
          <span className="text-sm">{t("miFitness.fileCount", { count: files.length })}</span>
        </div>
      ) : null}
      {preview ? (
        <div className="grid gap-3">
          <p>
            {t("miFitness.summary", {
              readings: preview.choices.length,
              activities: preview.activities.length,
              conflicts: conflicts.length,
            })}
          </p>
          {conflicts.length ? (
            <div className="max-h-80 space-y-3 overflow-y-auto rounded-box border border-base-300 p-3">
              {conflicts.map(({ date, metric, candidates }) => {
                const id = `${date}:${metric}`;
                return (
                  <label key={id} className="grid gap-1">
                    <span className="text-sm">
                      {date} · {t(`miFitness.metrics.${metric}`)}
                    </span>
                    <select
                      className="select select-bordered select-sm w-full"
                      disabled={busy}
                      value={selection[id] ?? 0}
                      onChange={(event) =>
                        setSelection((selected) => ({
                          ...selected,
                          [id]: Number(event.target.value),
                        }))
                      }
                    >
                      {candidates.map(({ source, value }, index) => (
                        <option key={source} value={index}>
                          {value} · {source}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          ) : null}
          <button
            type="button"
            className="btn btn-primary btn-sm justify-self-start"
            disabled={busy || (!preview.choices.length && !preview.activities.length)}
            onClick={save}
          >
            {t("miFitness.save")}
          </button>
        </div>
      ) : null}
      <div role="status" className="text-sm">
        {state === "busy" ? t("miFitness.working") : null}
        {state === "failed" ? t("miFitness.failed") : null}
        {state === "saved" ? t("miFitness.saved") : null}
      </div>
    </ProfileSection>
  );
}
