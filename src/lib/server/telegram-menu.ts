import { z } from "zod";
import { env } from "@/lib/env";
import { t } from "@/lib/i18n-server";

type Button = { text: string; style?: "primary" | "success" } & (
  | { callback_data: string }
  | { url: string }
);
type InlineKeyboard = { inline_keyboard: Button[][] };
type ReplyKeyboard = {
  keyboard: { text: string }[][];
  is_persistent: true;
  resize_keyboard: true;
};
export type TelegramMarkup =
  InlineKeyboard | ReplyKeyboard | { force_reply: true; input_field_placeholder: string };
export type TelegramReply = { text: string; markup?: TelegramMarkup; navigation?: boolean };
export type TelegramView = "menu" | "today" | "week" | "workouts" | "log";
export type TelegramInput = "water" | "weight" | "sleep" | "food";
export type TelegramList = "habit" | "supplement";

export const callbackInput = z
  .string()
  .regex(
    /^(?:nav:(?:menu|today|week|workouts|log|water)|prompt:(?:water|weight|sleep|food)|water:(?:250|500)|list:(?:habit|supplement):\d{1,5}|mark:(?:habit|supplement):[1-9]\d{0,14}:\d{1,5}|save:[0-9a-f-]{36})$/,
  );

const mainActions = [
  [
    ["today", "nav:today"],
    ["week", "nav:week"],
  ],
  [
    ["water", "prompt:water"],
    ["log", "nav:log"],
  ],
  [["workouts", "nav:workouts"]],
  [
    ["habits", "list:habit:0"],
    ["supplements", "list:supplement:0"],
  ],
] as const;

export function mainKeyboard(lang: string): ReplyKeyboard {
  return {
    keyboard: mainActions.map((row) =>
      row.map(([key]) => ({ text: t(`telegram.menu.${key}`, {}, lang) })),
    ),
    is_persistent: true,
    resize_keyboard: true,
  };
}

export function mainKeyboardAction(text: string, lang: string) {
  const previousLang = lang === "en" ? "ru" : "en";
  if ([lang, previousLang].some((locale) => text === t("telegram.menu.water250", {}, locale))) {
    return "prompt:water";
  }
  return mainActions
    .flat()
    .find(
      ([key]) =>
        text === t(`telegram.menu.${key}`, {}, lang) ||
        text === t(`telegram.menu.${key}`, {}, previousLang),
    )?.[1];
}

function button(lang: string, key: string, data: string): Button {
  return { text: t(`telegram.menu.${key}`, {}, lang), callback_data: data };
}

function webButton(lang: string, path: string, key = "web"): Button[] {
  const origin = env.BETTER_AUTH_URL;
  return origin?.startsWith("https://")
    ? [{ text: t(`telegram.menu.${key}`, {}, lang), url: new URL(path, origin).href }]
    : [];
}

function entryKeyboard(lang: string): InlineKeyboard {
  return {
    inline_keyboard: [
      [button(lang, "weight", "prompt:weight"), button(lang, "sleep", "prompt:sleep")],
      [button(lang, "food", "prompt:food")],
      [button(lang, "back", "nav:menu"), ...webButton(lang, "/")],
    ],
  };
}

export function menuView(lang: string, view: "menu" | "log"): TelegramReply {
  return {
    text: t(`telegram.menu.${view}Screen`, {}, lang),
    markup: view === "menu" ? mainKeyboard(lang) : entryKeyboard(lang),
    navigation: view !== "menu",
  };
}

export function workoutsView(lang: string, text: string): TelegramReply {
  const links = [
    ...webButton(lang, "/workouts", "openWorkouts"),
    ...webButton(lang, "/cardio", "openCardio"),
  ];
  return {
    text,
    markup: {
      inline_keyboard: [...(links.length ? [links] : []), [button(lang, "back", "nav:menu")]],
    },
    navigation: true,
  };
}

export function settingsReply(lang: string, text: string): TelegramReply {
  const web = webButton(lang, "/settings/notifications", "openSettings");
  return { text, markup: web.length ? { inline_keyboard: [web] } : undefined };
}

export function sleepAlreadyLogged(lang: string, date: string): TelegramReply {
  const web = webButton(lang, `/wellbeing?date=${date}`, "openSleep");
  return {
    text: t("experience.sleepExists", {}, lang),
    markup: { inline_keyboard: [...(web.length ? [web] : []), [button(lang, "back", "nav:menu")]] },
  };
}

const fields = ["water", "weight", "sleep", "food"] as const;

export function promptInput(lang: string, field: TelegramInput): TelegramReply {
  return {
    text: t(`telegram.menu.prompt.${field}`, {}, lang),
    markup: {
      force_reply: true,
      input_field_placeholder: t(`telegram.menu.example.${field}`, {}, lang),
    },
  };
}

export function inputFromPrompt(text: string | undefined, lang: string): TelegramInput | undefined {
  return fields.find(
    (field) =>
      text !== undefined &&
      (text === t(`telegram.menu.prompt.${field}`, {}, lang) ||
        text === t(`telegram.menu.prompt.${field}`, {}, lang === "en" ? "ru" : "en")),
  );
}

export function listView(
  lang: string,
  kind: TelegramList,
  items: Array<{ id: number; name: string; marked: boolean }>,
  requestedPage: number,
  feedback?: string,
): TelegramReply {
  const perPage = 8;
  const last = Math.max(0, Math.ceil(items.length / perPage) - 1);
  const page = Math.max(0, Math.min(last, requestedPage));
  const rows: Button[][] = items.slice(page * perPage, (page + 1) * perPage).map((item) => [
    {
      text: `${item.marked ? "✓ " : "○ "}${Array.from(item.name.trim()).slice(0, 48).join("")}`,
      callback_data: `mark:${kind}:${item.id}:${page}`,
    },
  ]);
  const pages = [];
  if (page > 0) pages.push(button(lang, "previous", `list:${kind}:${page - 1}`));
  if (page < last) pages.push(button(lang, "next", `list:${kind}:${page + 1}`));
  if (pages.length) rows.push(pages);
  rows.push([button(lang, "back", "nav:menu")]);
  const lines = [
    t(kind === "habit" ? "telegram.menu.habits" : "telegram.menu.supplements", {}, lang),
    t(items.length ? "telegram.menu.markHint" : "telegram.empty", {}, lang),
    ...(feedback ? [feedback] : []),
  ];
  return { text: lines.join("\n\n"), markup: { inline_keyboard: rows }, navigation: true };
}
