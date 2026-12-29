"use client";

import { useEffect, useRef, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import { type HaSensorOptions, type HaSensors, haFields } from "@/lib/home-assistant-fields";

type State = {
  enabled: boolean;
  tokenSaved: boolean;
  sensors: HaSensors | null;
  lastSyncAt: string | null;
  lastError: string | null;
};

const path = "/api/v1/integrations/home-assistant";

export function HomeAssistantSettings({ onSync }: { onSync: (reveal: boolean) => void }) {
  const t = useT();
  const task = useProfileTask();
  const resource = useDayResource<State>(path);
  const [mapping, setSelected] = useState<HaSensors | null>(null);
  const [token, setToken] = useState("");
  const [suggestions, setSuggestions] = useState<HaSensorOptions | null>(null);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const sensorList = useRef<HTMLFieldSetElement>(null);
  const state = resource.data;
  const selected = mapping ?? state?.sensors ?? {};
  const accessToken = token.trim() || undefined;

  const canLoad = state?.enabled && state.tokenSaved;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the revision reloads suggestions after replacing a saved token.
  useEffect(() => {
    if (!canLoad) return;
    const controller = new AbortController();
    setCatalogLoading(true);
    setCatalogError("");
    void profileRequest<{ sensors: HaSensorOptions }>(`${path}?view=sensors`, {
      signal: controller.signal,
    })
      .then(({ sensors }) => {
        if (!controller.signal.aborted) setSuggestions(sensors);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setCatalogError(error instanceof Error ? error.message : "");
      })
      .finally(() => {
        if (!controller.signal.aborted) setCatalogLoading(false);
      });
    return () => controller.abort();
  }, [canLoad, catalogRevision]);

  function listSensors() {
    void task.run(async () => {
      const result = await profileMutation<{ sensors: HaSensorOptions }>(path, "POST", {
        action: "list",
        token: accessToken,
      });
      setSuggestions(result.sensors);
      setCatalogError("");
      sensorList.current?.scrollIntoView({ block: "start" });
    });
  }

  return (
    <ProfileSection title="Home Assistant" hint={t("homeAssistant.hint")}>
      {!state || resource.failed ? (
        <WaitForData {...resource} />
      ) : !state.enabled ? (
        <p className="text-sm">{t("homeAssistant.disabled")}</p>
      ) : (
        <>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (
                Boolean(selected.sleep_duration?.trim()) !== Boolean(selected.sleep_end?.trim())
              ) {
                task.setError(t("homeAssistant.sleepPair"));
                return;
              }
              void task.run(async () => {
                await profileMutation(path, "POST", {
                  action: "connect",
                  sensors: Object.fromEntries(
                    Object.entries(selected).filter(([, value]) => value.trim()),
                  ),
                  token: accessToken,
                });
                setSelected(null);
                setToken("");
                if (accessToken) setCatalogRevision((value) => value + 1);
                resource.reload();
              }, t("suiteProfile.saved"));
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t("homeAssistant.token")}
              <input
                type="password"
                autoComplete="new-password"
                className="input w-full"
                placeholder={state.tokenSaved ? t("homeAssistant.tokenSaved") : undefined}
                value={token}
                onChange={(event) => setToken(event.target.value)}
                maxLength={8192}
                disabled={task.pending}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={!accessToken || task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await profileMutation(path, "POST", {
                      action: "save-token",
                      token: accessToken,
                    });
                    setToken("");
                    setCatalogRevision((value) => value + 1);
                    resource.reload();
                  }, t("homeAssistant.tokenSaved"))
                }
              >
                {t("homeAssistant.saveToken")}
              </button>
              {state.tokenSaved && <span className="text-sm">{t("homeAssistant.tokenSaved")}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={listSensors}
                disabled={
                  task.pending || (canLoad && catalogLoading) || !(accessToken || state.tokenSaved)
                }
              >
                {t("homeAssistant.find")}
              </button>
              {canLoad && catalogLoading && (
                <span role="status" className="text-sm">
                  {t("suiteProfile.loading")}
                </span>
              )}
              {catalogError && (
                <p role="alert" className="text-error text-sm">
                  {catalogError}
                </p>
              )}
            </div>
            {suggestions && (
              <p className="text-sm">
                {t(
                  Object.values(suggestions).some((items) => items?.length)
                    ? "homeAssistant.found"
                    : "homeAssistant.noMatches",
                )}
              </p>
            )}
            <fieldset ref={sensorList} className="grid scroll-my-24 gap-3 sm:grid-cols-2">
              <legend className="sr-only">{t("homeAssistant.sensorFields")}</legend>
              {haFields.map((field) => {
                const label = field.startsWith("sleep_")
                  ? t(`homeAssistant.${field}`)
                  : t(`healthImport.fields.${field}`);
                const options = suggestions?.[field] ?? [];
                const change = (id: string) => setSelected({ ...selected, [field]: id });
                return (
                  <div key={field} className="flex flex-col gap-1">
                    <label className="flex flex-col gap-1 text-sm">
                      {label}
                      <input
                        className="input w-full"
                        maxLength={191}
                        autoComplete="off"
                        value={selected[field] ?? ""}
                        onChange={(event) => change(event.target.value)}
                        disabled={task.pending}
                      />
                    </label>
                    {options.length > 0 && (
                      <select
                        className="select w-full"
                        aria-label={t("homeAssistant.pickSensor", { metric: label })}
                        value={
                          options.some(({ id }) => id === selected[field]) ? selected[field] : ""
                        }
                        disabled={task.pending}
                        onChange={(event) => change(event.target.value)}
                      >
                        <option value="">{t("homeAssistant.pickSensor", { metric: label })}</option>
                        {options.map(({ id, kind, name, available }) => (
                          <option key={id} value={id}>
                            {kind ? t(`homeAssistant.sensorKinds.${kind}`) : (name ?? label)} · {id}
                            {available ? "" : ` · ${t("homeAssistant.sensorUnavailable")}`}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={
                  task.pending ||
                  !(accessToken || state.tokenSaved) ||
                  !Object.values(selected).some((value) => value.trim())
                }
              >
                {t("common.save")}
              </button>
            </div>
          </form>
          {state.tokenSaved && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={task.pending || !state.sensors}
                  onClick={() =>
                    void task.run(async () => {
                      try {
                        const result = await profileMutation<State>(path, "POST", {
                          action: "sync",
                        });
                        onSync(!result.lastError);
                      } finally {
                        resource.reload();
                      }
                    })
                  }
                >
                  {t("providers.sync")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-error"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await profileMutation(path, "POST", { action: "disconnect" });
                      setSelected(null);
                      setToken("");
                      setSuggestions(null);
                      resource.reload();
                    })
                  }
                >
                  {t("providers.disconnect")}
                </button>
                {state.lastSyncAt && (
                  <span className="text-sm">
                    {t("homeAssistant.lastSync", { date: state.lastSyncAt })}
                  </span>
                )}
              </div>
              {state.lastError && !task.error && (
                <p className="text-error text-sm">{t(`homeAssistant.${state.lastError}`)}</p>
              )}
            </>
          )}
          <ProfileFeedback {...task} reveal />
        </>
      )}
    </ProfileSection>
  );
}
