"use client";

import Image from "next/image";
import { type FormEvent, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useT } from "@/i18n/client";
import {
  type MeasurementSite,
  measurementSites,
  type PhotoPose,
  photoPoses,
} from "@/lib/wellbeing";
import { DayField, useDayResource, WaitForData } from "./day-data";

interface Measurement {
  measured_on: string;
  site: MeasurementSite;
  value_cm: number;
}
interface Composition {
  measured_on: string;
  body_fat_pct: number | null;
  muscle_pct: number | null;
}
interface Photo {
  id: number;
  taken_on: string;
  pose: PhotoPose;
  width: number;
  height: number;
}

export function BodyScreen() {
  const dates = useDayResource<{ date: string }>("/api/v1/wellbeing");
  const [date, setDate] = useState<string>();
  const current = date ?? dates.data?.date;
  if (!current) return <WaitForData {...dates} />;
  return (
    <div className="flex flex-col gap-4">
      <DayField date={current} onChange={setDate} />
      <Measurements key={current} date={current} />
      <Photos date={current} />
    </div>
  );
}

function Measurements({ date }: { date: string }) {
  const t = useT();
  const task = useProfileTask();
  const path = `/api/v1/body/measurements/${date}`;
  const compositionPath = `/api/v1/body/composition/${date}`;
  const history = useDayResource<{ rows: Measurement[] }>("/api/v1/body/measurements");
  const measurements = useDayResource<Measurement[]>(path);
  const composition = useDayResource<Composition | null>(compositionPath);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const sites = Object.fromEntries(
      measurementSites.flatMap((site) => {
        const value = form.get(site);
        return value ? [[site, Number(value)]] : [];
      }),
    );
    void task.run(async () => {
      await profileMutation(path, "PUT", { sites });
      measurements.reload();
      history.reload();
    }, t("suiteProfile.saved"));
  }
  function saveComposition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fat = form.get("fat");
    const muscle = form.get("muscle");
    void task.run(async () => {
      await profileMutation(
        compositionPath,
        fat || muscle ? "PUT" : "DELETE",
        fat || muscle
          ? { body_fat_pct: fat ? Number(fat) : null, muscle_pct: muscle ? Number(muscle) : null }
          : undefined,
      );
      composition.reload();
    }, t("suiteProfile.saved"));
  }
  return (
    <>
      <ProfileSection title={t("wellbeing.measurements")}>
        {measurements.data ? (
          <form onSubmit={save} className="flex flex-col gap-3">
            <fieldset className="grid gap-3 sm:grid-cols-2" disabled={task.pending}>
              {measurementSites.map((site) => (
                <label key={site} className="flex flex-col gap-1 text-sm">
                  {t(`wellbeing.sites.${site}`)}
                  <input
                    name={site}
                    type="number"
                    min={0.1}
                    max={999.9}
                    step={0.1}
                    className="input w-full"
                    defaultValue={
                      measurements.data?.find((row) => row.site === site)?.value_cm ?? ""
                    }
                  />
                </label>
              ))}
            </fieldset>
            <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
              {t("suiteProfile.save")}
            </button>
          </form>
        ) : (
          <WaitForData {...measurements} />
        )}
        <ProfileFeedback {...task} />
        {history.data?.rows.length ? (
          <details className="text-sm">
            <summary>{t("wellbeing.measurementHistory")}</summary>
            <ul className="max-h-56 divide-y divide-base-300 overflow-auto">
              {[...history.data.rows].reverse().map((row) => (
                <li key={`${row.measured_on}:${row.site}`} className="py-2">
                  <time dateTime={row.measured_on}>{row.measured_on}</time> ·{" "}
                  {t(`wellbeing.sites.${row.site}`)} · {row.value_cm}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </ProfileSection>
      <ProfileSection title={t("wellbeing.composition")}>
        {composition.data !== undefined ? (
          <form onSubmit={saveComposition} className="flex flex-col gap-3">
            <fieldset className="grid gap-3 sm:grid-cols-2" disabled={task.pending}>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.bodyFat")}
                <input
                  type="number"
                  name="fat"
                  min={0}
                  max={100}
                  step={0.1}
                  className="input w-full"
                  defaultValue={composition.data?.body_fat_pct ?? ""}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("wellbeing.muscle")}
                <input
                  type="number"
                  name="muscle"
                  min={0}
                  max={80}
                  step={0.1}
                  className="input w-full"
                  defaultValue={composition.data?.muscle_pct ?? ""}
                />
              </label>
            </fieldset>
            <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
              {t("suiteProfile.save")}
            </button>
          </form>
        ) : (
          <WaitForData {...composition} />
        )}
      </ProfileSection>
    </>
  );
}

async function resizeImage(file: File) {
  const image = await createImageBitmap(file);
  try {
    const factor = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * factor));
    canvas.height = Math.max(1, Math.round(image.height * factor));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  } finally {
    image.close();
  }
}

function Photos({ date }: { date: string }) {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const result = useDayResource<Photo[]>("/api/v1/photos");
  const [pose, setPose] = useState<PhotoPose>("front");
  const [before, setBefore] = useState<number>();
  const [after, setAfter] = useState<number>();
  const options = result.data?.filter((photo) => photo.pose === pose) ?? [];
  const selected = [
    options.find((photo) => photo.id === before) ?? options.at(-1),
    options.find((photo) => photo.id === after) ?? options[0],
  ];

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return;
    const element = event.currentTarget;
    void task.run(async () => {
      const prepared = await resizeImage(file).catch(() => null);
      if (!prepared) throw new Error(t("wellbeing.invalidPhoto"));
      form.set("file", prepared, "progress.jpg");
      form.set("taken_on", date);
      await profileMutation("/api/v1/photos", "POST", form);
      element.reset();
      result.reload();
    }, t("suiteProfile.saved"));
  }
  return (
    <ProfileSection title={t("wellbeing.photos")}>
      <form className="flex flex-wrap items-end gap-3" onSubmit={upload}>
        <label className="flex flex-col gap-1 text-sm">
          {t("wellbeing.photoFile")}
          <input type="file" name="file" accept="image/*" className="file-input" required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("wellbeing.pose")}
          <select name="pose" className="select">
            {photoPoses.map((option) => (
              <option key={option} value={option}>
                {t(`wellbeing.poses.${option}`)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-outline" disabled={task.pending}>
          {t("wellbeing.upload")}
        </button>
      </form>
      <ProfileFeedback {...task} />
      <label className="flex flex-col gap-1 self-start text-sm">
        {t("wellbeing.comparePose")}
        <select
          className="select"
          value={pose}
          onChange={(event) => {
            setPose(event.target.value as PhotoPose);
            setBefore(undefined);
            setAfter(undefined);
          }}
        >
          {photoPoses.map((option) => (
            <option key={option} value={option}>
              {t(`wellbeing.poses.${option}`)}
            </option>
          ))}
        </select>
      </label>
      {options.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {selected.map(
            (photo, index) =>
              photo && (
                <div key={index ? "after" : "before"} className="flex min-w-0 flex-col gap-2">
                  <label className="flex flex-col gap-1 text-sm">
                    {t(index ? "wellbeing.after" : "wellbeing.before")}
                    <select
                      className="select w-full"
                      value={photo.id}
                      onChange={(event) =>
                        (index ? setAfter : setBefore)(Number(event.target.value))
                      }
                    >
                      {options.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.taken_on}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Image
                    src={`/api/v1/photos/${photo.id}/file`}
                    alt={t(`wellbeing.poses.${photo.pose}`)}
                    width={photo.width}
                    height={photo.height}
                    className="h-auto w-full rounded-box"
                    loading="lazy"
                    unoptimized
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm self-start"
                    disabled={task.pending}
                    onClick={async () => {
                      if (
                        !(await confirm({ description: t("wellbeing.deletePhoto"), danger: true }))
                      )
                        return;
                      await task.run(async () => {
                        await profileMutation(`/api/v1/photos/${photo.id}`, "DELETE");
                        result.reload();
                      });
                    }}
                  >
                    {t("common.delete")}
                  </button>
                </div>
              ),
          )}
        </div>
      )}
    </ProfileSection>
  );
}
