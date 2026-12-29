export const miMetrics = [
  "steps",
  "active_kcal",
  "resting_hr",
  "stress_avg",
  "spo2_avg",
  "sleep_min",
  "weight_kg",
] as const;
export type MiMetric = (typeof miMetrics)[number];
export type MiReading = { date: string; metric: MiMetric; value: number };
export type MiCandidate = { source: string; value: number; updated: number };
export type MiChoice = Omit<MiReading, "value"> & { candidates: MiCandidate[] };
type MiActivity = {
  external_id: string;
  performed_on: string;
  started_at: string;
  duration_min: number;
  kind: "other";
};

const limits: Record<MiMetric, [number, number, boolean]> = {
  steps: [0, 250_000, true],
  active_kcal: [0, 30_000, false],
  resting_hr: [25, 250, true],
  stress_avg: [0, 100, false],
  spo2_avg: [1, 100, false],
  sleep_min: [1, 1440, true],
  weight_kg: [20, 500, false],
};

export function validMiReading({ metric, value }: MiReading) {
  const [min, max, integer] = limits[metric];
  return (
    Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value))
  );
}

function* csvRecords(text: string) {
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && !field) quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      row.push(field);
      yield row;
      row = [];
      field = "";
    } else field += char;
  }
  if (quoted) throw new Error("Unterminated CSV field");
  if (row.length || field) yield [...row, field];
}

function seconds(value: unknown): number {
  const number = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return number > 10_000_000_000 ? number / 1000 : number;
}

export async function readMiFitness(
  files: { name: string; text(): Promise<string> }[],
  timezone: string,
) {
  const dateFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const day = (value: number) => {
    const parts = Object.fromEntries(
      dateFormat.formatToParts(new Date(value * 1000)).map(({ type, value: part }) => [type, part]),
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
  };
  const metrics = new Map<string, MiChoice>();
  const activities = new Map<string, MiActivity>();
  for (const [fileIndex, file] of files.entries()) {
    const records = csvRecords((await file.text()).replace(/^\uFEFF/, ""));
    const headers = records.next().value;
    const columns = headers ? Object.fromEntries(headers.map((name, index) => [name, index])) : {};
    if (["Key", "Time", "Value", "UpdateTime"].some((key) => columns[key] === undefined)) continue;
    const sports = /hlth_center_sport_record\.csv$/i.test(file.name);
    for (const row of records) {
      const key = row[columns.Key];
      const daily = row[columns.Tag] === "daily_report";
      if (!sports && !daily && !["sleep", "weight", "resting_heart_rate"].includes(key)) continue;
      if (columns.Tag !== undefined && !daily) continue;
      const updated = seconds(row[columns.UpdateTime]) || 0;
      let data: Record<string, unknown> | null;
      try {
        data = JSON.parse(row[columns.Value]);
      } catch {
        continue;
      }
      if (!data || typeof data !== "object") continue;
      const timestamp =
        seconds(sports ? data.start_time : key === "sleep" ? data.wake_up_time : undefined) ||
        seconds(row[columns.Time]);
      if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > 4_102_444_800) continue;
      const date = day(timestamp);
      if (sports) {
        const duration = Math.round(Number(data.duration) / 60);
        if (duration < 1 || duration > 1440 || !Number.isFinite(duration)) continue;
        const id = `mi-fitness:${timestamp}:${String(data.sport_type ?? "other").slice(0, 20)}`;
        activities.set(id, {
          external_id: id,
          performed_on: date,
          started_at: new Date(timestamp * 1000).toISOString(),
          duration_min: duration,
          kind: "other",
        });
        continue;
      }
      const add = (metric: MiMetric, raw: unknown) => {
        if (typeof raw !== "number") return;
        const value = Math.round(raw * 100) / 100;
        if (!validMiReading({ date, metric, value })) return;
        const id = `${date}:${metric}`;
        const source = `${fileIndex + 1}. ${file.name} · ${key}`;
        const record = metrics.get(id) ?? { date, metric, candidates: [] };
        const found = record.candidates.findIndex((entry) => entry.source === source);
        if (found < 0) record.candidates.push({ source, value, updated });
        else if (record.candidates[found].updated <= updated)
          record.candidates[found] = { source, value, updated };
        metrics.set(id, record);
      };
      if (key === "steps") add("steps", data.steps);
      if (key === "calories") add("active_kcal", data.calories);
      if (key === "resting_heart_rate") add("resting_hr", data.bpm);
      if (key === "heart_rate") add("resting_hr", data.avg_rhr);
      if (key === "stress") add("stress_avg", data.avg_stress);
      if (key === "spo2") add("spo2_avg", data.avg_spo2);
      if (key === "sleep") add("sleep_min", data.total_duration ?? data.duration);
      if (key === "weight") add("weight_kg", data.weight);
    }
  }
  const choices = [...metrics.values()].sort((a, b) => a.date.localeCompare(b.date));
  for (const entry of choices) {
    entry.candidates.sort((a, b) => b.updated - a.updated);
    const seen = new Set<number>();
    entry.candidates = entry.candidates.filter(({ value }) => {
      if (seen.has(value)) return false;
      seen.add(value);
      return true;
    });
  }
  return { choices, activities: [...activities.values()] };
}
