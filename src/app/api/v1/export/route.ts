import { csvDatasets } from "@/lib/reports";
import { exportToCsv, exportUserDiary } from "@/lib/server/diary-export";
import { privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";

export const GET = wellbeingRoute(async ({ userId, error }, request) => {
  const format = request.nextUrl.searchParams.get("format") ?? "json";
  const dataset = csvDatasets.find((item) => item === request.nextUrl.searchParams.get("dataset"));
  if (format !== "json" && (format !== "csv" || !dataset))
    return error("errors.invalid_request", 400);
  const diary = await exportUserDiary(userId);
  if (format === "csv" && dataset) {
    return new Response(exportToCsv(diary[dataset]), {
      headers: {
        ...privateFoodHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fitapp-${dataset}.csv"`,
      },
    });
  }
  return Response.json(
    {
      format_version: 1,
      exported_at: new Date().toISOString(),
      datasets: Object.fromEntries(Object.entries(diary).map(([name, data]) => [name, data.rows])),
    },
    {
      headers: {
        ...privateFoodHeaders,
        "Content-Disposition": 'attachment; filename="fitapp-diary.json"',
      },
    },
  );
});
