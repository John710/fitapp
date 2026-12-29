"use client";

import { type FormEvent, useRef, useState } from "react";
import { ProfileFeedback, profileMutation, useProfileTask } from "@/components/profile/profile-ui";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useDayResource } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";
import type { FoodProduct, FoodRecipe } from "@/lib/food-catalog";
import {
  diaryNutrients,
  type FoodEntry,
  type MealSlot,
  maxEntryNutrient,
  maxPortionGrams,
  mealSlots,
} from "@/lib/food-diary";
import type { FoodDraft } from "@/lib/food-draft";
import { FoodCatalogPicker } from "./food-catalog";

interface Props {
  date: string;
  meal: MealSlot;
  entry?: FoodEntry;
  onSave: (entry: FoodEntry) => void;
  onClose: () => void;
}

export function FoodEntryDialog({ date, meal, entry, onSave, onClose }: Props) {
  const t = useT();
  const task = useProfileTask();
  const drafting = useProfileTask();
  const ai = useDayResource<{ enabled: boolean } | null>("/api/v1/ai/settings");
  const requestId = useRef<string | null>(null);
  const [draft, setDraft] = useState<FoodDraft>();
  const [revision, revise] = useState(0);
  const [browse, setBrowse] = useState(!entry);
  const [selected, setSelected] = useState<FoodProduct | FoodRecipe | null>(null);
  const product = selected && "unit_kind" in selected ? selected : null;
  const recipe = selected && "servings" in selected ? selected : null;
  const kind =
    product || entry?.product_id ? "product" : recipe || entry?.recipe_id ? "recipe" : "quick";

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const grams = form.get("quantity_g");
    const nutrients = Object.fromEntries(diaryNutrients.map((key) => [key, Number(form.get(key))]));
    const manual = {
      ...nutrients,
      name: form.get("name"),
      quantity_g: grams ? Number(grams) : null,
    };
    const values = {
      meal_slot: form.get("meal_slot"),
      ...(kind === "product"
        ? {
            source: "product",
            quantity_g: Number(grams),
            ...(product && { product_id: product.id }),
          }
        : kind === "recipe"
          ? {
              source: "recipe",
              servings: Number(form.get("servings")),
              ...(recipe && { recipe_id: recipe.id }),
            }
          : { ...manual, ...(!entry && draft ? { source: "ai" } : {}) }),
    };
    void task.run(async () => {
      if (!entry) requestId.current ??= crypto.randomUUID();
      const saved = entry
        ? await profileMutation<FoodEntry>(`/api/v1/food-entries/${entry.id}`, "PATCH", values)
        : await profileMutation<FoodEntry>("/api/v1/food-entries", "POST", {
            ...values,
            logged_on: date,
            request_id: requestId.current,
          });
      onSave(saved);
    });
  }

  return (
    <DialogShell
      title={t(entry ? "foodDiary.editEntry" : "foodDiary.addEntry")}
      closeLabel={t("common.close")}
      onClose={() => {
        if (!task.pending) onClose();
      }}
    >
      {!entry && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-pressed={!browse && !selected}
            onClick={() => {
              setSelected(null);
              setBrowse(false);
            }}
          >
            {t("foodCatalog.quick")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-pressed={browse || Boolean(selected)}
            onClick={() => setBrowse(!browse)}
          >
            {t("foodCatalog.choose")}
          </button>
        </div>
      )}
      {!entry && kind === "quick" && !browse && ai.data?.enabled && (
        <form
          className="mb-3 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const text = new FormData(event.currentTarget).get("description");
            void drafting.run(async () => {
              const result = await profileMutation<FoodDraft>("/api/v1/ai/food-draft", "POST", {
                text,
              });
              setDraft(result);
              revise((value) => value + 1);
            });
          }}
        >
          <label className="flex flex-1 flex-col gap-1 text-sm">
            {t("ai.description")}
            <input
              name="description"
              className="input w-full"
              required
              minLength={3}
              maxLength={1000}
              disabled={drafting.pending}
            />
          </label>
          <button
            type="submit"
            className="btn btn-outline"
            disabled={drafting.pending || task.pending}
          >
            {t("ai.draft")}
          </button>
          <ProfileFeedback {...drafting} />
        </form>
      )}
      {browse ? (
        <FoodCatalogPicker
          onSelect={(item) => {
            setSelected(item);
            setBrowse(false);
          }}
        />
      ) : (
        <form className="flex flex-col gap-4" key={revision} onSubmit={save}>
          <fieldset
            disabled={task.pending || drafting.pending}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            {kind === "quick" ? (
              <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
                <span className="font-medium">{t("foodDiary.name")}</span>
                <input
                  name="name"
                  className="input w-full"
                  required
                  maxLength={255}
                  defaultValue={entry?.name ?? draft?.name}
                />
              </label>
            ) : (
              <p className="font-medium sm:col-span-2">{selected?.name ?? entry?.name}</p>
            )}
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">{t("foodDiary.meal")}</span>
              <select name="meal_slot" className="select w-full" defaultValue={meal}>
                {mealSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {t(`foodDiary.meals.${slot}`)}
                  </option>
                ))}
              </select>
            </label>
            {kind === "recipe" ? (
              <label className="flex flex-col gap-1.5 text-sm">
                {t("foodCatalog.servings")}
                <input
                  name="servings"
                  type="number"
                  step={0.01}
                  min={0.01}
                  max={9999.99}
                  required
                  className="input w-full"
                  defaultValue={entry?.servings ?? 1}
                />
              </label>
            ) : (
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">
                  {kind === "product" ? t("foodCatalog.servingAmount") : t("foodDiary.portion")}
                </span>
                <input
                  name="quantity_g"
                  type="number"
                  className="input w-full"
                  min={0.01}
                  max={maxPortionGrams}
                  step={0.01}
                  required={kind === "product"}
                  defaultValue={
                    entry?.quantity_g ??
                    product?.serving_grams ??
                    draft?.quantity_g ??
                    (kind === "product" ? 100 : "")
                  }
                />
              </label>
            )}
            {kind === "quick" && (
              <>
                <p className="text-base-content/70 text-sm sm:col-span-2">
                  {t(draft ? "ai.reviewDraft" : "foodDiary.portionHint")}
                </p>
                {diaryNutrients.map((key) => (
                  <label key={key} className="flex flex-col gap-1.5 text-sm">
                    <span className="font-medium">{t(`nutritionTargets.${key}`)}</span>
                    <input
                      name={key}
                      type="number"
                      className="input w-full"
                      required
                      min={0}
                      max={maxEntryNutrient}
                      step={0.01}
                      defaultValue={entry?.[key] ?? draft?.[key] ?? (key === "kcal" ? "" : 0)}
                    />
                  </label>
                ))}
              </>
            )}
          </fieldset>
          <ProfileFeedback {...task} />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={task.pending}
              onClick={onClose}
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={task.pending || drafting.pending}
            >
              {t("suiteProfile.save")}
            </button>
          </div>
        </form>
      )}
    </DialogShell>
  );
}
