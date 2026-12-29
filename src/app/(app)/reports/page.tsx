import { getTranslations } from "next-intl/server";
import { ReportScreen } from "@/components/reports/report-screen";

export default async function Page() {
  const t = await getTranslations("reports");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("title")}</h1>
      <ReportScreen />
    </div>
  );
}
