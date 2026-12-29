/**
 * FitApp — the catalogue of notification sources the user can switch on and off.
 *
 * One entry per `type` a notification can carry: the profile renders a switch per entry
 * (grouped), the server drops a notification whose type the recipient turned off, and the
 * background jobs raise only these types (plus the unswitchable "test"). A type missing
 * from the stored preferences means "on" — sources added later must not stay silent until
 * the user finds the switch. Pure module: safe to import from client components.
 * (The suite pattern from HomeHub's lib/notify-types.ts.)
 */

import { splitShoutrrrTargets } from "@/lib/notification-targets";

export const NOTIFICATION_GROUPS = [
  { id: "goals", labelKey: "profile.notifGroups.goals" },
  { id: "reports", labelKey: "profile.notifGroups.reports" },
] as const;

export type NotificationGroupId = (typeof NOTIFICATION_GROUPS)[number]["id"];

export interface NotificationSourceDef {
  /** The `type` stored on the notification row (and the preferences key). */
  type: string;
  group: NotificationGroupId;
  /** Message key of the switch label in the profile. */
  labelKey: string;
  /** Message key of the one-line explanation under the label. */
  hintKey: string;
}

const source = (type: string, group: NotificationGroupId): NotificationSourceDef => ({
  type,
  group,
  labelKey: `profile.notifSources.${type}`,
  hintKey: `profile.notifHints.${type}`,
});

/**
 * Event notifications arrive with v0.4 (goals, achievements, weekly reports). The
 * catalogue is declared from the start so stored preferences stay compatible and the
 * profile shows one switchboard in every release.
 */
export const NOTIFICATION_SOURCES: NotificationSourceDef[] = [
  source("goal_achieved", "goals"),
  source("milestone_reached", "goals"),
  source("weekly_report", "reports"),
];

const KNOWN_TYPES = new Set(NOTIFICATION_SOURCES.map((entry) => entry.type));

/** Whether `type` is one of the switchable sources (the "test" type deliberately is not). */
export function isNotificationType(type: string): boolean {
  return KNOWN_TYPES.has(type);
}

export type NotificationPrefs = Record<string, boolean>;

/** Parses the stored preferences JSON; anything unreadable means "everything on". */
export function parseNotificationPrefs(raw: string | null | undefined): NotificationPrefs {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: NotificationPrefs = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "boolean") out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/** Whether notifications of this type reach the user; unknown/absent means on. */
export function isNotificationEnabled(prefs: NotificationPrefs, type: string): boolean {
  if (!isNotificationType(type)) return true;
  return prefs[type] !== false;
}

/**
 * Whether one shoutrrr target is a usable address: it must carry a scheme
 * (`gotify://host/token`, `https://…`). A bare token/host has no service to route to —
 * the shoutrrr CLI answers "unknown service" and nothing is delivered.
 */
export function isValidShoutrrrTarget(target: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(target.trim());
}

/** Whether every target of a shoutrrr field value is usable. */
export function shoutrrrTargetsValid(value: string): boolean {
  const targets = splitShoutrrrTargets(value);
  return targets.length > 0 && targets.every(isValidShoutrrrTarget);
}

/** The full switchboard for the profile UI: every known type, defaulting to on. */
export function resolveNotificationPrefs(prefs: NotificationPrefs): NotificationPrefs {
  const out: NotificationPrefs = {};
  for (const entry of NOTIFICATION_SOURCES) out[entry.type] = prefs[entry.type] !== false;
  return out;
}
