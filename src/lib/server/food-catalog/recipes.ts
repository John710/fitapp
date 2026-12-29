import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { z } from "zod";
import { deleteReturning } from "@/db/helpers";
import { db, dialect, schema, writeBatch } from "@/db/index";
import * as mysql from "@/db/schema-mysql/nutrition";
import * as pg from "@/db/schema-pg/nutrition";
import { utcTimestamp } from "@/lib/dates";
import type { FoodRecipe } from "@/lib/food-catalog";
import type { recipeInput } from "./schemas";

type RecipeInput = z.infer<typeof recipeInput>;
const { recipes, recipeItems, products } = schema;

export async function listRecipes(userId: number, id?: number) {
  const own = and(eq(recipes.userId, userId), id === undefined ? undefined : eq(recipes.id, id));
  const selected = await db
    .select()
    .from(recipes)
    .where(own)
    .orderBy(asc(recipes.name), asc(recipes.id))
    .limit(100);
  if (!selected.length) return [];
  const ingredients = await db
    .select({ ingredient: recipeItems, product: products })
    .from(recipeItems)
    .innerJoin(products, and(eq(products.id, recipeItems.productId), eq(products.userId, userId)))
    .where(
      inArray(
        recipeItems.recipeId,
        selected.map((recipe) => recipe.id),
      ),
    )
    .orderBy(asc(recipeItems.position), asc(recipeItems.id));
  const result = new Map<number, FoodRecipe>(
    selected.map((recipe) => [
      recipe.id,
      {
        id: recipe.id,
        name: recipe.name,
        description: recipe.description,
        servings: Number(recipe.servings),
        items: [],
        per_serving: { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: null },
      },
    ]),
  );
  for (const { ingredient, product } of ingredients) {
    const target = result.get(ingredient.recipeId);
    if (!target) continue;
    const grams = Number(ingredient.quantityG);
    const ratio = grams / (100 * target.servings);
    target.items.push({ product_id: ingredient.productId, quantity_g: grams });
    target.per_serving.kcal += Number(product.kcal) * ratio;
    target.per_serving.protein_g += Number(product.proteinG) * ratio;
    target.per_serving.carbs_g += Number(product.carbsG) * ratio;
    target.per_serving.fat_g += Number(product.fatG) * ratio;
    if (product.fiberG !== null)
      target.per_serving.fiber_g =
        (target.per_serving.fiber_g ?? 0) + Number(product.fiberG) * ratio;
  }
  return [...result.values()];
}

export async function getRecipe(userId: number, id: number) {
  return (await listRecipes(userId, id))[0] ?? null;
}

export class RecipeIngredientsError extends Error {}

export async function saveRecipe(userId: number, input: RecipeInput, id?: number) {
  const expected = [...new Set(input.items.map((item) => item.product_id))];
  const owned = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.userId, userId), inArray(products.id, expected)));
  if (owned.length !== expected.length) throw new RecipeIngredientsError();
  const values = {
    name: input.name,
    description: input.description ?? null,
    servings: input.servings.toFixed(2),
    updatedAt: utcTimestamp(),
  };
  const items = (recipeId: number) =>
    input.items.map((item, position) => ({
      recipeId,
      productId: item.product_id,
      quantityG: item.quantity_g.toFixed(2),
      position,
    }));
  let saved: number | null;
  if (id !== undefined) {
    const own = and(eq(recipes.userId, userId), eq(recipes.id, id));
    const guarded = sql`${recipeItems.recipeId} in (select ${recipes.id} from ${recipes} where ${own})`;
    const existing = await getRecipe(userId, id);
    if (!existing) return null;
    // The recipe row update locks it for the batch. A concurrent delete causes the
    // ingredient insert to fail its foreign key rather than create orphan records.
    await writeBatch([
      db.update(recipes).set(values).where(own),
      db.delete(recipeItems).where(guarded),
      db.insert(recipeItems).values(items(id)),
    ]);
    saved = id;
  } else if (dialect === "mysql") {
    saved = await (db as unknown as MySql2Database).transaction(async (tx) => {
      const [row] = await tx
        .insert(mysql.recipes)
        .values({ ...values, userId })
        .$returningId();
      await tx.insert(mysql.recipeItems).values(items(row.id));
      return row.id;
    });
  } else if (dialect === "pg") {
    saved = await (db as unknown as NodePgDatabase).transaction(async (tx) => {
      const [row] = await tx
        .insert(pg.recipes)
        .values({ ...values, userId })
        .returning({ id: pg.recipes.id });
      await tx.insert(pg.recipeItems).values(items(row.id));
      return row.id;
    });
  } else {
    saved = db.transaction((tx) => {
      const row = tx
        .insert(recipes)
        .values({ ...values, userId })
        .returning({ id: recipes.id })
        .get();
      tx.insert(recipeItems).values(items(row.id)).run();
      return row.id;
    });
  }
  return getRecipe(userId, saved);
}

export async function removeRecipe(userId: number, id: number) {
  return Boolean(await deleteReturning(recipes, recipes.id, id, eq(recipes.userId, userId)));
}
