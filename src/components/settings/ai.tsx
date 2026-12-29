"use client";

import type { FormEvent } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";

type Settings = {
  provider: string;
  base_url: string;
  model: string;
  enabled: boolean;
  key_configured: boolean;
};

export function AiSettings() {
  const t = useT();
  const task = useProfileTask();
  const resource = useDayResource<Settings | null>("/api/v1/ai/settings");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const values = new FormData(formElement);
    const secret = values.get("secret");
    void task.run(async () => {
      await profileMutation("/api/v1/ai/settings", "PUT", {
        provider: values.get("provider"),
        base_url: values.get("url"),
        model: values.get("model"),
        enabled: values.get("enabled") === "on",
        ...(values.get("remove") === "on" ? { api_key: null } : secret ? { api_key: secret } : {}),
      });
      const field = formElement.elements.namedItem("secret");
      if (field instanceof HTMLInputElement) field.value = "";
      resource.reload();
    }, t("suiteProfile.saved"));
  }

  return (
    <ProfileSection title={t("ai.title")} hint={t("ai.settingsHint")}>
      {resource.data === undefined || resource.failed ? (
        <WaitForData {...resource} />
      ) : (
        <form className="flex flex-col gap-3" onSubmit={save} key={JSON.stringify(resource.data)}>
          <fieldset className="grid gap-3 sm:grid-cols-2" disabled={task.pending}>
            <label className="flex flex-col gap-1 text-sm">
              {t("ai.provider")}
              <select
                className="select w-full"
                name="provider"
                defaultValue={resource.data?.provider ?? "openai_compatible"}
              >
                <option value="openai_compatible">{t("ai.openai")}</option>
                <option value="ollama">Ollama</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("ai.model")}
              <input
                name="model"
                className="input w-full"
                required
                maxLength={120}
                defaultValue={resource.data?.model}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("ai.url")}
              <input
                name="url"
                type="url"
                className="input w-full"
                required
                maxLength={255}
                defaultValue={resource.data?.base_url}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("healthImport.keys")}
              <input
                name="secret"
                type="password"
                className="input w-full"
                autoComplete="new-password"
                maxLength={4096}
                placeholder={resource.data?.key_configured ? t("ai.keySaved") : undefined}
              />
            </label>
            <label className="label text-sm">
              <input
                name="enabled"
                className="checkbox checkbox-sm"
                type="checkbox"
                defaultChecked={resource.data?.enabled}
              />
              {t("ai.enabled")}
            </label>
            {resource.data?.key_configured && (
              <label className="label text-sm">
                <input name="remove" className="checkbox checkbox-sm" type="checkbox" />
                {t("ai.removeKey")}
              </label>
            )}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary" disabled={task.pending}>
              {t("suiteProfile.save")}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={task.pending || !resource.data}
              onClick={() =>
                void task.run(async () => {
                  await profileMutation("/api/v1/ai/test", "POST");
                }, t("ai.testPassed"))
              }
            >
              {t("ai.test")}
            </button>
          </div>
        </form>
      )}
      <ProfileFeedback {...task} reveal />
    </ProfileSection>
  );
}
