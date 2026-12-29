import { and, asc, count, desc, eq, max, sql } from "drizzle-orm";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { utcTimestamp } from "@/lib/dates";
import type { FoodProduct, FoodProductInput } from "@/lib/food-catalog";
import { isUniqueViolation } from "@/lib/sql-errors";

const { products, foodEntries } = schema;

export function readProduct(row: typeof products.$inferSelect): FoodProduct {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    barcode: row.barcode,
    unit_kind: row.unitKind === "ml" ? "ml" : "g",
    source: row.source === "off" ? "off" : "custom",
    kcal: Number(row.kcal),
    protein_g: Number(row.proteinG),
    carbs_g: Number(row.carbsG),
    fat_g: Number(row.fatG),
    fiber_g: row.fiberG === null ? null : Number(row.fiberG),
    serving_name: row.servingName,
    serving_grams: row.servingGrams === null ? null : Number(row.servingGrams),
    is_favorite: row.isFavorite,
  };
}

export async function listProducts(userId: number, query = "", filter = "", offset = 0) {
  const search = query ? `%${query.toLowerCase().replace(/[!%_]/g, "!$&")}%` : null;
  const conditions = and(
    eq(products.userId, userId),
    search
      ? sql`(lower(${products.name}) like ${search} escape '!' or lower(${products.brand}) like ${search} escape '!' or ${products.barcode} like ${search} escape '!')`
      : undefined,
    filter === "favorite" ? eq(products.isFavorite, true) : undefined,
  );
  if (filter === "recent" || filter === "frequent") {
    const usage = db
      .select({
        productId: foodEntries.productId,
        uses: count().as("uses"),
        newest: max(foodEntries.createdAt).as("newest"),
      })
      .from(foodEntries)
      .where(eq(foodEntries.userId, userId))
      .groupBy(foodEntries.productId)
      .as("usage");
    const rows = await db
      .select({ product: products })
      .from(products)
      .innerJoin(usage, eq(usage.productId, products.id))
      .where(conditions)
      .orderBy(desc(filter === "recent" ? usage.newest : usage.uses), desc(products.id))
      .limit(100)
      .offset(offset);
    return rows.map(({ product }) => readProduct(product));
  }
  const rows = await db
    .select()
    .from(products)
    .where(conditions)
    .orderBy(asc(products.name), asc(products.id))
    .limit(100)
    .offset(offset);
  return rows.map(readProduct);
}

export async function getProduct(userId: number, id: number) {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.userId, userId), eq(products.id, id)));
  return row ? readProduct(row) : null;
}

export async function findProductByBarcode(userId: number, barcode: string) {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.userId, userId), eq(products.barcode, barcode)));
  return row ? readProduct(row) : null;
}

function productValues(input: Partial<FoodProductInput>) {
  return {
    name: input.name,
    unitKind: input.unit_kind,
    brand: input.brand,
    barcode: input.barcode,
    kcal: input.kcal?.toFixed(2),
    proteinG: input.protein_g?.toFixed(2),
    carbsG: input.carbs_g?.toFixed(2),
    fatG: input.fat_g?.toFixed(2),
    fiberG: input.fiber_g === null ? null : input.fiber_g?.toFixed(2),
    servingName: input.serving_name,
    servingGrams: input.serving_grams === null ? null : input.serving_grams?.toFixed(2),
    isFavorite: input.is_favorite,
    updatedAt: utcTimestamp(),
  };
}

export async function createProduct(
  userId: number,
  input: FoodProductInput,
  source: FoodProduct["source"] = "custom",
) {
  try {
    return readProduct(
      await insertReturning(
        products,
        {
          ...productValues(input),
          userId,
          source,
          name: input.name,
          kcal: input.kcal.toFixed(2),
        },
        products.id,
      ),
    );
  } catch (error) {
    if (source !== "off" || !input.barcode || !isUniqueViolation(error)) throw error;
    const existing = await findProductByBarcode(userId, input.barcode);
    if (!existing) throw error;
    return existing;
  }
}

export async function updateProduct(userId: number, id: number, input: Partial<FoodProductInput>) {
  const row = await updateReturning(
    products,
    products.id,
    id,
    productValues(input),
    eq(products.userId, userId),
  );
  return row ? readProduct(row) : getProduct(userId, id);
}

export async function removeProduct(userId: number, id: number) {
  return Boolean(await deleteReturning(products, products.id, id, eq(products.userId, userId)));
}
