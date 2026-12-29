import { addDays, diffDays } from "./dates";

export function diaryStreak(
  today: string,
  logged: ReadonlySet<string>,
  breaks: ReadonlySet<string>,
) {
  const days = [...new Set([...logged, ...breaks])].filter((day) => day <= today).sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    if (previous !== null && diffDays(previous, day) !== 1) run = 0;
    if (!breaks.has(day) && logged.has(day)) best = Math.max(best, ++run);
    previous = day;
  }
  let cursor = logged.has(today) || breaks.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (logged.has(cursor) || breaks.has(cursor)) {
    if (!breaks.has(cursor)) current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}
