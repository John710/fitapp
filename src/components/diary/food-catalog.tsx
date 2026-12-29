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
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DialogShell } from "@/components/ui/dialog-shell";
import { useT } from "@/i18n/client";
import type { ExternalFood, FoodProduct, FoodRecipe } from "@/lib/food-catalog";
import { diaryNutrients } from "@/lib/food-diary";

type CatalogItem = FoodProduct | FoodRecipe;
type Filter = "" | "favorite" | "recent" | "frequent";

function ProductPicker({
  select,
  refresh = 0,
  initialFilter = "",
}: {
  select: (product: FoodProduct) => void;
  refresh?: number;
  initialFilter?: Filter;
}) {
  const t = useT();
  const [results, setResults] = useState<FoodProduct[]>([]);
  const [mode, setMode] = useState<Filter>(initialFilter);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh and retry invalidate the catalog request.
  useEffect(() => {
    const request = new AbortController();
    const params = new URLSearchParams({ q: query, filter: mode, offset: String(offset) });
    void profileRequest<FoodProduct[]>(`/api/v1/products?${params}`, { signal: request.signal })
      .then((items) => {
        if (!request.signal.aborted) {
          setResults(items);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus("error");
      });
    return () => request.abort();
  }, [query, mode, offset, refresh, retry]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("query") ?? "").trim();
    setQuery(value);
    if (value) setMode("");
    setOffset(0);
    setStatus("loading");
    setRetry((value) => value + 1);
  }

  return (
    <div className="flex flex-col gap-3">
      <form className="flex flex-wrap gap-2" onSubmit={search}>
        <input
          aria-label={t("foodCatalog.search")}
          placeholder={t("foodCatalog.search")}
          name="query"
          maxLength={100}
          className="input min-w-0 flex-1"
        />
        <button type="submit" className="btn btn-outline">
          {t("foodCatalog.search")}
        </button>
      </form>
      <select
        aria-label={t("foodCatalog.filter")}
        className="select w-full"
        value={mode}
        onChange={(event) => {
          setMode(event.target.value as Filter);
          setOffset(0);
          setStatus("loading");
        }}
      >
        <option value="">{t("foodCatalog.all")}</option>
        <option value="favorite">{t("foodCatalog.favorites")}</option>
        <option value="recent">{t("foodCatalog.recent")}</option>
        <option value="frequent">{t("foodCatalog.frequent")}</option>
      </select>
      {status === "loading" && (
        <div role="status" aria-label={t("suiteProfile.loading")} className="skeleton h-12" />
      )}
      {status === "error" && (
        <div className="flex items-center justify-between gap-2">
          <p role="alert" className="text-error text-sm">
            {t("suiteProfile.error")}
          </p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setStatus("loading");
              setRetry((value) => value + 1);
            }}
          >
            {t("suiteProfile.retry")}
          </button>
        </div>
      )}
      {status === "ready" && (
        <>
          {results.length === 0 && (
            <p className="text-base-content/70 text-sm">{t("foodCatalog.noResults")}</p>
          )}
          <ul className="max-h-56 divide-y divide-base-300 overflow-auto">
            {results.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  className="btn btn-ghost w-full justify-start text-left"
                  onClick={() => select(product)}
                >
                  <span className="truncate">
                    {product.name}
                    {product.brand ? ` · ${product.brand}` : ""}
                  </span>
                  {product.is_favorite && (
                    <>
                      <span aria-hidden>★</span>
                      <span className="sr-only">{t("foodCatalog.favorite")}</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {(offset > 0 || results.length === 100) && (
            <div className="flex gap-2">
              {offset > 0 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setStatus("loading");
                    setOffset(offset - 100);
                  }}
                >
                  {t("foodCatalog.previous")}
                </button>
              )}
              {results.length === 100 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setStatus("loading");
                    setOffset(offset + 100);
                  }}
                >
                  {t("foodCatalog.next")}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DirectoryPicker({ select }: { select: (product: FoodProduct) => void }) {
  const t = useT();
  const task = useProfileTask();
  const [results, setResults] = useState<ExternalFood[] | null>(null);
  const [needsScan, setNeedsScan] = useState(false);

  function lookup(query: string) {
    void task.run(async () => {
      setResults(null);
      if (/^\d{4,24}$/.test(query)) {
        const found = await profileRequest<{
          product: FoodProduct | null;
          external: ExternalFood | null;
        }>(`/api/v1/foods/barcode/${query}`);
        if (found.product) select(found.product);
        else setResults(found.external ? [found.external] : []);
      } else {
        setResults(
          await profileRequest<ExternalFood[]>(
            `/api/v1/foods/search?q=${encodeURIComponent(query)}`,
          ),
        );
      }
    });
  }

  const BarcodeDetector = (
    globalThis as typeof globalThis & {
      BarcodeDetector?: new () => {
        detect(image: ImageBitmap): Promise<Array<{ rawValue: string }>>;
      };
    }
  ).BarcodeDetector;

  async function scan(file?: File) {
    if (!file || !BarcodeDetector) return;
    setNeedsScan(false);
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const [code] = await new BarcodeDetector().detect(bitmap);
        if (!code || !/^\d{4,24}$/.test(code.rawValue)) setNeedsScan(true);
        else lookup(code.rawValue);
      } finally {
        bitmap.close();
      }
    } catch {
      setNeedsScan(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          lookup(String(new FormData(event.currentTarget).get("query") ?? "").trim());
        }}
      >
        <input
          name="query"
          aria-label={t("foodCatalog.externalSearch")}
          placeholder={t("foodCatalog.externalSearch")}
          required
          minLength={2}
          maxLength={80}
          className="input min-w-0 flex-1"
        />
        <button type="submit" className="btn btn-outline" disabled={task.pending}>
          {t("foodCatalog.search")}
        </button>
      </form>
      {BarcodeDetector && (
        <label className="flex flex-col gap-1 text-sm">
          {t("foodCatalog.scan")}
          <input
            className="file-input file-input-sm w-full"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={task.pending}
            onChange={(event) => void scan(event.target.files?.[0])}
          />
        </label>
      )}
      {needsScan && (
        <p role="status" className="text-sm">
          {t("foodCatalog.scanFallback")}
        </p>
      )}
      <ProfileFeedback {...task} />
      {results?.length === 0 && <p className="text-sm">{t("foodCatalog.noResults")}</p>}
      <ul className="max-h-56 divide-y divide-base-300 overflow-auto">
        {results?.map((row) => (
          <li key={row.barcode} className="flex items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="truncate">{row.name}</p>
              {row.partial && (
                <p className="text-base-content/70 text-sm">{t("foodCatalog.partial")}</p>
              )}
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () =>
                  select(
                    await profileMutation<FoodProduct>("/api/v1/products/from-off", "POST", {
                      barcode: row.barcode,
                    }),
                  ),
                )
              }
            >
              {t("foodCatalog.useProduct")}
            </button>
          </li>
        ))}
      </ul>
      <a
        className="link self-start text-sm"
        href="https://world.openfoodfacts.org/"
        target="_blank"
        rel="noreferrer"
      >
        Open Food Facts
      </a>
    </div>
  );
}

function RecipePicker({
  select,
  refresh = 0,
}: {
  select: (recipe: FoodRecipe) => void;
  refresh?: number;
}) {
  const t = useT();
  const [items, setItems] = useState<FoodRecipe[] | null>(null);
  const [error, setError] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh invalidates the catalog request.
  useEffect(() => {
    const controller = new AbortController();
    void profileRequest<FoodRecipe[]>("/api/v1/recipes", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setItems(data);
          setError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [refresh]);
  return error ? (
    <p role="alert" className="text-error text-sm">
      {t("suiteProfile.error")}
    </p>
  ) : items === null ? (
    <div role="status" aria-label={t("suiteProfile.loading")} className="skeleton h-12" />
  ) : items.length === 0 ? (
    <p className="text-sm">{t("foodCatalog.noResults")}</p>
  ) : (
    <ul className="max-h-56 divide-y divide-base-300 overflow-auto">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className="btn btn-ghost w-full justify-start text-left"
            onClick={() => select(item)}
          >
            {item.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function FoodCatalogPicker({ onSelect }: { onSelect: (item: CatalogItem) => void }) {
  const t = useT();
  const [tab, setTab] = useState<"local" | "external" | "recipe">("local");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {(["local", "external", "recipe"] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={tab === value}
            className={`btn btn-sm ${tab === value ? "btn-primary" : "btn-outline"}`}
            onClick={() => setTab(value)}
          >
            {t(value === "external" ? "experience.barcode" : `foodCatalog.tabs.${value}`)}
          </button>
        ))}
      </div>
      {tab === "local" && <ProductPicker select={onSelect} initialFilter="recent" />}
      {tab === "external" && <DirectoryPicker select={onSelect} />}
      {tab === "recipe" && <RecipePicker select={onSelect} />}
    </div>
  );
}

function ProductEditor({
  product,
  close,
  saved,
}: {
  product?: FoodProduct;
  close: () => void;
  saved: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const portion = form.get("serving_grams");
    const fiber = form.get("fiber_g");
    void task.run(async () => {
      await profileMutation(
        product ? `/api/v1/products/${product.id}` : "/api/v1/products",
        product ? "PATCH" : "POST",
        {
          name: form.get("name"),
          brand: form.get("brand") || null,
          barcode: form.get("barcode") || null,
          unit_kind: form.get("unit_kind"),
          kcal: Number(form.get("kcal")),
          protein_g: Number(form.get("protein_g")),
          carbs_g: Number(form.get("carbs_g")),
          fat_g: Number(form.get("fat_g")),
          fiber_g: fiber ? Number(fiber) : null,
          serving_name: form.get("serving_name") || null,
          serving_grams: portion ? Number(portion) : null,
          is_favorite: form.has("is_favorite"),
        },
      );
      saved();
    });
  }
  return (
    <DialogShell
      title={t(product ? "foodCatalog.editProduct" : "foodCatalog.newProduct")}
      closeLabel={t("common.close")}
      onClose={() => {
        if (!task.pending) close();
      }}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <fieldset disabled={task.pending} className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            {t("foodDiary.name")}
            <input
              name="name"
              className="input w-full"
              required
              maxLength={255}
              defaultValue={product?.name}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.brand")}
            <input
              name="brand"
              className="input w-full"
              maxLength={255}
              defaultValue={product?.brand ?? ""}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.barcode")}
            <input
              name="barcode"
              className="input w-full"
              inputMode="numeric"
              pattern="[0-9]{4,24}"
              defaultValue={product?.barcode ?? ""}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.unit")}
            <select
              name="unit_kind"
              className="select w-full"
              defaultValue={product?.unit_kind ?? "g"}
            >
              <option value="g">{t("foodCatalog.g")}</option>
              <option value="ml">{t("foodCatalog.ml")}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              name="is_favorite"
              type="checkbox"
              className="checkbox"
              defaultChecked={product?.is_favorite}
            />
            {t("foodCatalog.favorite")}
          </label>
          <p className="text-sm sm:col-span-2">{t("foodCatalog.per100")}</p>
          {([...diaryNutrients, "fiber_g"] as const).map((field) => (
            <label key={field} className="flex flex-col gap-1 text-sm">
              {t(`nutritionTargets.${field}`)}
              <input
                name={field}
                type="number"
                step={0.01}
                min={0}
                max={field === "kcal" ? 900 : 100}
                required={field !== "fiber_g"}
                className="input w-full"
                defaultValue={product?.[field] ?? (field === "fiber_g" ? "" : 0)}
              />
            </label>
          ))}
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.servingName")}
            <input
              name="serving_name"
              className="input w-full"
              maxLength={100}
              defaultValue={product?.serving_name ?? ""}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.servingAmount")}
            <input
              name="serving_grams"
              type="number"
              className="input w-full"
              min={0.01}
              max={999999.99}
              step={0.01}
              defaultValue={product?.serving_grams ?? ""}
            />
          </label>
        </fieldset>
        <ProfileFeedback {...task} />
        <button type="submit" className="btn btn-primary self-end" disabled={task.pending}>
          {t("suiteProfile.save")}
        </button>
      </form>
    </DialogShell>
  );
}

export function ProductsPage() {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const [current, setCurrent] = useState<FoodProduct | "new" | null>(null);
  const [selected, setSelected] = useState<FoodProduct | null>(null);
  const [revision, refresh] = useState(0);
  const updated = () => {
    setCurrent(null);
    setSelected(null);
    refresh(revision + 1);
  };
  return (
    <>
      <ProfileSection title={t("nav.products")}>
        <button
          type="button"
          className="btn btn-primary self-start"
          onClick={() => setCurrent("new")}
        >
          {t("foodCatalog.newProduct")}
        </button>
        <ProductPicker refresh={revision} select={setSelected} />
        {selected && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{selected.name}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setCurrent(selected)}
            >
              {t("common.edit")}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={task.pending}
              onClick={async () => {
                if (
                  !(await confirm({
                    description: t("foodCatalog.removePrompt", { name: selected.name }),
                    danger: true,
                  }))
                )
                  return;
                await task.run(async () => {
                  await profileMutation(`/api/v1/products/${selected.id}`, "DELETE");
                  updated();
                });
              }}
            >
              {t("common.delete")}
            </button>
          </div>
        )}
        <ProfileFeedback {...task} />
      </ProfileSection>
      <ProfileSection title="Open Food Facts">
        <DirectoryPicker select={updated} />
      </ProfileSection>
      {current && (
        <ProductEditor
          product={current === "new" ? undefined : current}
          close={() => setCurrent(null)}
          saved={updated}
        />
      )}
    </>
  );
}

function RecipeEditor({
  recipe,
  close,
  saved,
}: {
  recipe?: FoodRecipe;
  close: () => void;
  saved: () => void;
}) {
  const t = useT();
  const task = useProfileTask();
  const serial = useRef(recipe?.items.length ?? 0);
  const [items, setItems] = useState(
    () =>
      recipe?.items.map((item, index) => ({
        id: index,
        product: item.product_id,
        amount: item.quantity_g,
        label: "",
      })) ?? [],
  );
  const [names, setNames] = useState<Record<number, string>>({});
  const [adding, setAdding] = useState(!recipe);
  useEffect(() => {
    const controller = new AbortController();
    const ids = [...new Set(recipe?.items.map((item) => item.product_id) ?? [])];
    void Promise.all(
      ids.map(async (id) => {
        const product = await profileRequest<FoodProduct>(`/api/v1/products/${id}`, {
          signal: controller.signal,
        }).catch(() => null);
        return [id, product?.name ?? String(id)];
      }),
    ).then((rows) => {
      if (!controller.signal.aborted) setNames(Object.fromEntries(rows));
    });
    return () => controller.abort();
  }, [recipe]);

  return (
    <DialogShell
      title={t(recipe ? "foodCatalog.editRecipe" : "foodCatalog.newRecipe")}
      closeLabel={t("common.close")}
      onClose={() => {
        if (!task.pending) close();
      }}
      size="lg"
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void task.run(async () => {
            await profileMutation(
              recipe ? `/api/v1/recipes/${recipe.id}` : "/api/v1/recipes",
              recipe ? "PATCH" : "POST",
              {
                name: data.get("name"),
                description: data.get("description") || null,
                servings: Number(data.get("servings")),
                items: items.map((item) => ({
                  product_id: item.product,
                  quantity_g: Number(data.get(`quantity-${item.id}`)),
                })),
              },
            );
            saved();
          });
        }}
      >
        <fieldset className="grid gap-3" disabled={task.pending}>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodDiary.name")}
            <input
              name="name"
              className="input w-full"
              required
              maxLength={255}
              defaultValue={recipe?.name}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.description")}
            <textarea
              name="description"
              className="textarea w-full"
              maxLength={3000}
              defaultValue={recipe?.description ?? ""}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("foodCatalog.servings")}
            <input
              name="servings"
              type="number"
              className="input w-full"
              required
              min={0.01}
              max={9999.99}
              step={0.01}
              defaultValue={recipe?.servings ?? 1}
            />
          </label>
          {items.map((item) => (
            <div key={item.id} className="flex items-end gap-2">
              <label className="flex flex-1 flex-col gap-1 text-sm">
                {t("foodCatalog.ingredientAmount", {
                  name: item.label || names[item.product] || String(item.product),
                })}
                <input
                  name={`quantity-${item.id}`}
                  type="number"
                  className="input w-full"
                  required
                  min={0.01}
                  max={999999.99}
                  step={0.01}
                  defaultValue={item.amount}
                />
              </label>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setItems(items.filter((value) => value.id !== item.id))}
              >
                {t("common.delete")}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-outline justify-self-start"
            onClick={() => setAdding(!adding)}
          >
            {t("foodCatalog.addIngredient")}
          </button>
        </fieldset>
        <ProfileFeedback {...task} />
        <button
          type="submit"
          className="btn btn-primary self-end"
          disabled={task.pending || !items.length}
        >
          {t("suiteProfile.save")}
        </button>
      </form>
      {adding && (
        <ProductPicker
          select={(product) => {
            setItems((previous) => [
              ...previous,
              {
                id: serial.current++,
                product: product.id,
                amount: product.serving_grams ?? 100,
                label: product.name,
              },
            ]);
            setAdding(false);
          }}
        />
      )}
    </DialogShell>
  );
}

export function RecipesPage() {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const [current, setCurrent] = useState<FoodRecipe | "new" | null>(null);
  const [selected, setSelected] = useState<FoodRecipe | null>(null);
  const [revision, refresh] = useState(0);
  const updated = () => {
    setCurrent(null);
    setSelected(null);
    refresh(revision + 1);
  };
  return (
    <ProfileSection title={t("nav.recipes")}>
      <button
        type="button"
        className="btn btn-primary self-start"
        onClick={() => setCurrent("new")}
      >
        {t("foodCatalog.newRecipe")}
      </button>
      <RecipePicker refresh={revision} select={setSelected} />
      {selected && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">
            {selected.name} ·{" "}
            {t("foodCatalog.kcalPerServing", { kcal: Math.round(selected.per_serving.kcal) })}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setCurrent(selected)}
          >
            {t("common.edit")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={task.pending}
            onClick={async () => {
              if (
                !(await confirm({
                  description: t("foodCatalog.removePrompt", { name: selected.name }),
                  danger: true,
                }))
              )
                return;
              await task.run(async () => {
                await profileMutation(`/api/v1/recipes/${selected.id}`, "DELETE");
                updated();
              });
            }}
          >
            {t("common.delete")}
          </button>
        </div>
      )}
      <Link href="/products" className="link self-start text-sm">
        {t("nav.products")}
      </Link>
      <ProfileFeedback {...task} />
      {current && (
        <RecipeEditor
          recipe={current === "new" ? undefined : current}
          close={() => setCurrent(null)}
          saved={updated}
        />
      )}
    </ProfileSection>
  );
}
