import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FoodDiary } from "@/components/diary/food-diary";
import { isDiaryDate } from "@/lib/food-diary";

export default async function DiaryPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const [{ date }, t] = await Promise.all([searchParams, getTranslations()]);
  const selected = isDiaryDate(date) ? date : undefined;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("experience.food")}</h1>
      <nav className="flex flex-wrap gap-2" aria-label={t("experience.food")}>
        <Link href="/products" className="btn btn-outline btn-sm">
          {t("settings.products_link")}
        </Link>
        <Link href="/recipes" className="btn btn-outline btn-sm">
          {t("settings.recipes_link")}
        </Link>
        <Link href="/settings/targets" className="btn btn-outline btn-sm">
          {t("settings.targets_link")}
        </Link>
      </nav>
      <FoodDiary key={selected ?? "today"} date={selected} />
    </div>
  );
}
