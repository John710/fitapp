import { eq } from "drizzle-orm";
import { db, schema } from "@/db/index";
import { utcTimestamp } from "@/lib/dates";
import { env } from "@/lib/env";
import type { ExternalFood } from "@/lib/food-catalog";
import { rateLimited } from "@/lib/rate-limit";
import { guardedFetch } from "@/lib/server/http-fetch";
import { isUniqueViolation } from "@/lib/sql-errors";
import { barcodeSchema } from "./schemas";

const fields =
  "code,product_name,product_name_en,product_name_ru,brands,quantity,nutrition_data_per,nutriments";
const { offProductsCache, offSearchCache } = schema;
const dayMs = 86_400_000;

export class FoodDirectoryError extends Error {
  readonly status: 429 | 503;

  constructor(status: 429 | 503) {
    super("Open Food Facts unavailable");
    this.status = status;
  }
}

function amount(input: unknown, maximum: number) {
  const parsed =
    typeof input === "number" || (typeof input === "string" && input.trim()) ? Number(input) : NaN;
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.round(Math.min(parsed, maximum) * 100) / 100
    : null;
}

export function normalizeOffProduct(input: unknown, locale: string): ExternalFood | null {
  if (!input || typeof input !== "object") return null;
  const row = input as Record<string, unknown>;
  const barcode = barcodeSchema.safeParse(row.code);
  const name = [row[`product_name_${locale}`], row.product_name, row.product_name_en].find(
    (value): value is string => typeof value === "string" && Boolean(value.trim()),
  );
  if (!barcode.success || !name || !row.nutriments || typeof row.nutriments !== "object")
    return null;
  const nutrients = row.nutriments as Record<string, unknown>;
  const energy = amount(nutrients["energy-kj_100g"] ?? nutrients.energy_100g, 4000);
  const kcal =
    amount(nutrients["energy-kcal_100g"], 900) ??
    (energy === null ? null : amount(energy / 4.184, 900));
  if (kcal === null) return null;
  const protein = amount(nutrients.proteins_100g, 100);
  const carbs = amount(nutrients.carbohydrates_100g, 100);
  const fat = amount(nutrients.fat_100g, 100);
  return {
    barcode: barcode.data,
    name: name.trim().slice(0, 255),
    brand: typeof row.brands === "string" ? row.brands.trim().slice(0, 255) || null : null,
    unit_kind:
      typeof row.quantity === "string" && /\d\s*(ml|cl|dl|l|мл|л)\b/i.test(row.quantity)
        ? "ml"
        : "g",
    kcal,
    protein_g: protein ?? 0,
    carbs_g: carbs ?? 0,
    fat_g: fat ?? 0,
    fiber_g: amount(nutrients.fiber_100g, 100),
    partial: protein === null || carbs === null || fat === null,
  };
}

async function fetchOff(path: string, query: Record<string, string>, search = false) {
  if (rateLimited(search ? "off:search" : "off:barcode", search ? 10 : 80)) {
    throw new FoodDirectoryError(429);
  }
  const url = new URL(path, search ? env.OFF_SEARCH_URL : env.OFF_BASE_URL);
  url.search = new URLSearchParams({ ...query, fields }).toString();
  try {
    const response = await guardedFetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": env.OFF_USER_AGENT ?? "FitApp/0.1 (https://github.com/John710/fitapp)",
      },
      signal: AbortSignal.timeout(Math.min(env.OFF_TIMEOUT_MS, 30_000)),
    });
    if (response.status === 404 && !search) {
      await response.body?.cancel();
      return null;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new FoodDirectoryError(response.status === 429 ? 429 : 503);
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1_000_000) {
        await reader.cancel();
        throw new FoodDirectoryError(503);
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
  } catch (error) {
    if (error instanceof FoodDirectoryError) throw error;
    throw new FoodDirectoryError(503);
  }
}

export async function lookupOffBarcode(barcode: string, language: string) {
  const now = new Date();
  const [cached] = await db
    .select()
    .from(offProductsCache)
    .where(eq(offProductsCache.barcode, barcode));
  if (cached && cached.expiresAt > utcTimestamp(now)) {
    return cached.found && cached.payload
      ? normalizeOffProduct(JSON.parse(cached.payload), language)
      : null;
  }
  const result = await fetchOff(`/api/v2/product/${barcode}`, { lc: language });
  const row =
    result?.status === 1 && result.product && typeof result.product === "object"
      ? { ...result.product, code: barcode }
      : null;
  const values = {
    barcode,
    payload: row ? JSON.stringify(row) : null,
    found: row !== null,
    fetchedAt: utcTimestamp(now),
    expiresAt: utcTimestamp(new Date(now.getTime() + (row ? 7 : 1) * dayMs)),
  };
  try {
    await db.insert(offProductsCache).values(values);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    await db.update(offProductsCache).set(values).where(eq(offProductsCache.barcode, barcode));
  }
  return normalizeOffProduct(row, language);
}

export async function searchOff(query: string, language: string) {
  const queryKey = `${language}:${query.toLowerCase()}`;
  const now = new Date();
  const [cached] = await db
    .select()
    .from(offSearchCache)
    .where(eq(offSearchCache.queryKey, queryKey));
  if (cached && cached.expiresAt > utcTimestamp(now))
    return JSON.parse(cached.payload) as ExternalFood[];
  const result = await fetchOff(
    "/search",
    {
      q: query.replace(/[+!(){}[\]^"~*?:\\/|&-]/g, "\\$&"),
      page_size: "20",
      langs: language === "en" ? "en" : `${language},en`,
    },
    true,
  );
  if (!Array.isArray(result?.hits)) throw new FoodDirectoryError(503);
  const seen = new Set<string>();
  const matches = result.hits.flatMap<ExternalFood>((item: unknown) => {
    const food = normalizeOffProduct(item, language);
    if (!food || seen.has(food.barcode)) return [];
    seen.add(food.barcode);
    return [food];
  });
  const values = {
    queryKey,
    payload: JSON.stringify(matches),
    fetchedAt: utcTimestamp(now),
    expiresAt: utcTimestamp(new Date(now.getTime() + dayMs)),
  };
  try {
    await db.insert(offSearchCache).values(values);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    await db.update(offSearchCache).set(values).where(eq(offSearchCache.queryKey, queryKey));
  }
  return matches;
}
