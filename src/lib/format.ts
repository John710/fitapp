"use client";

/**
 * FitApp — number, quantity and date formatting for the interface.
 *
 * A Postgres numeric arrives as a string, so every helper starts with Number().
 * All functions are pure and locale-aware; dates are built in local time from their
 * `YYYY-MM-DD` parts so a day never shifts.
 */

import type { Locale } from "@/i18n/client";

function toNumber(value: number | string | null | undefined): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

/** A plain number with the given fraction digits: `1 234,5` with `digits = 1`. */
export function formatNumber(
  value: number | string | null | undefined,
  locale: Locale,
  digits = 2,
  minDigits = 0,
): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: digits,
  }).format(toNumber(value));
}

/** Weight in kilograms with one decimal: `81,4`. */
export function formatKg(value: number | string | null | undefined, locale: Locale): string {
  return formatNumber(value, locale, 1, 1);
}

/** Grams or millilitres rounded to whole units: `120`. */
export function formatGrams(value: number | string | null | undefined, locale: Locale): string {
  return formatNumber(value, locale, 0);
}

/** `2026-12-10T00:00:00.000Z` → `2026-12-10`. */
export function dayOf(value: string | Date): string {
  return String(value).slice(0, 10);
}

/** `2026-12-10` → `10.12.2026`, built in local time so the day never shifts. */
export function formatDate(value: string, locale: Locale): string {
  const [year, month, day] = dayOf(value).split("-").map(Number);
  if (!year || !month || !day) return dayOf(value);
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(year, month - 1, day));
}

/** `2026-12-10` → `10 дек. 2026 г.` — the short month a list of days reads well in. */
export function formatDay(value: string, locale: Locale): string {
  const [year, month, day] = dayOf(value).split("-").map(Number);
  if (!year || !month || !day) return dayOf(value);
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

/** `2026-12-10` → `вторник, 10 декабря` — the long heading of the Today and diary screens. */
export function formatLongDay(value: string, locale: Locale): string {
  const [year, month, day] = dayOf(value).split("-").map(Number);
  if (!year || !month || !day) return dayOf(value);
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(year, month - 1, day));
}
