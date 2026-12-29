import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { and, eq, gt, like, lt } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/index";
import { transaction, write } from "@/db/transactions";
import { upsert } from "@/db/upsert";
import { addDays, utcTimestamp } from "@/lib/dates";
import { acquireDbLock, DbLockBusyError, withDbLock } from "@/lib/db-lock";
import { env } from "@/lib/env";
import type { FoodDraft } from "@/lib/food-draft";
import { t } from "@/lib/i18n-server";
import { listActivity } from "@/lib/server/activity";
import { makeFoodDraft } from "@/lib/server/ai";
import { searchOff } from "@/lib/server/food-catalog/open-food-facts";
import { addQuickEntry, getFoodDiaryDay } from "@/lib/server/food-diary/store";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getReport } from "@/lib/server/reports";
import { getCalendar } from "@/lib/server/strength/calendar";
import {
  callbackInput,
  inputFromPrompt,
  listView,
  mainKeyboard,
  mainKeyboardAction,
  menuView,
  promptInput,
  settingsReply,
  sleepAlreadyLogged,
  type TelegramInput,
  type TelegramList,
  type TelegramMarkup,
  type TelegramReply,
  type TelegramView,
  workoutsView,
} from "@/lib/server/telegram-menu";
import { saveWeight } from "@/lib/server/weight/store";
import {
  listHabits,
  listSupplements,
  setHabitMark,
  setSupplementMark,
} from "@/lib/server/wellbeing/activity";
import { addSleepDuration, getSleep } from "@/lib/server/wellbeing/checkins";
import { addWater, getWaterDay } from "@/lib/server/wellbeing/hydration";
import { isUniqueViolation } from "@/lib/sql-errors";

const { notificationState, telegramCodes, telegramLinks, users } = schema;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const telegramConfigured = Boolean(
  env.TELEGRAM_BOT_TOKEN && /^[A-Za-z0-9_]{5,32}$/.test(env.TELEGRAM_BOT_USERNAME ?? ""),
);

export async function makeTelegramCode(userId: number) {
  if (!telegramConfigured) return null;
  const code = randomBytes(18).toString("base64url");
  const values = {
    fingerprint: digest(code),
    expiresAt: utcTimestamp(new Date(Date.now() + 10 * 60_000)),
  };
  await withDbLock(`telegram-link:${userId}`, async () => {
    await upsert(telegramCodes, { userId, ...values }, [telegramCodes.userId], values);
  });
  return {
    expires_at: values.expiresAt,
    url: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${code}`,
  };
}

export async function getTelegramLink(userId: number) {
  const [row] = await db
    .select({
      username: telegramLinks.username,
      linked_at: telegramLinks.linkedAt,
      notifications: telegramLinks.notificationsEnabled,
    })
    .from(telegramLinks)
    .where(eq(telegramLinks.userId, userId));
  return { configured: telegramConfigured, link: row ?? null };
}

export async function unlinkTelegram(userId: number) {
  await withDbLock(`telegram-link:${userId}`, async () => {
    await transaction(function* () {
      yield write((tx) => tx.delete(telegramLinks).where(eq(telegramLinks.userId, userId)));
      yield write((tx) => tx.delete(telegramCodes).where(eq(telegramCodes.userId, userId)));
    });
  });
}

async function connectChat(code: string, chatId: string, username: string | null) {
  const fingerprint = digest(code);
  const scope = and(
    eq(telegramCodes.fingerprint, fingerprint),
    gt(telegramCodes.expiresAt, utcTimestamp()),
  );
  const [initial] = await db.select().from(telegramCodes).where(scope);
  if (!initial) return null;
  return withDbLock(`telegram-link:${initial.userId}`, async () => {
    const [active] = await db.select().from(telegramCodes).where(scope);
    if (!active) return null;
    try {
      await transaction(function* () {
        yield write((tx) =>
          tx.insert(telegramLinks).values({ userId: active.userId, chatId, username }),
        );
        yield write((tx) =>
          tx.delete(telegramCodes).where(eq(telegramCodes.userId, active.userId)),
        );
      });
      return active.userId;
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  });
}

type TelegramMethod = "getUpdates" | "sendMessage" | "editMessageText" | "answerCallbackQuery";
async function telegramApi(
  method: TelegramMethod,
  args: Record<string, unknown>,
  timeout = 8000,
  shutdown?: AbortSignal,
) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!telegramConfigured || !token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const deadline = AbortSignal.timeout(timeout);
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
      signal: shutdown ? AbortSignal.any([deadline, shutdown]) : deadline,
      redirect: "error",
      cache: "no-store",
    });
    const data = (await response.json()) as {
      ok?: boolean;
      result?: unknown;
      description?: string;
    };
    if (
      method === "editMessageText" &&
      response.status === 400 &&
      data.description?.includes("message is not modified")
    )
      return true;
    return response.ok && data.ok ? (data.result ?? null) : null;
  } catch {
    return null;
  }
}

const recentDrafts = new Map<number, { id: string; expiry: number; value: FoodDraft }>();

async function sendMessage(chatId: string, message: string, markup?: TelegramMarkup) {
  return Boolean(
    await telegramApi("sendMessage", {
      chat_id: chatId,
      text: message.slice(0, 4000),
      ...(markup ? { reply_markup: markup } : {}),
    }),
  );
}

const callbackTransport = {
  async acknowledge(id: string) {
    await telegramApi("answerCallbackQuery", { callback_query_id: id }, 2500);
  },
  async edit(chatId: string, messageId: number, reply: TelegramReply) {
    return Boolean(
      await telegramApi("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text: reply.text.slice(0, 4000),
        reply_markup: reply.markup,
      }),
    );
  },
};

export async function sendTelegramReminder(userId: number, message: string) {
  const [row] = await db
    .select({ chat: telegramLinks.chatId })
    .from(telegramLinks)
    .where(and(eq(telegramLinks.userId, userId), eq(telegramLinks.notificationsEnabled, true)));
  return row ? sendMessage(row.chat, message) : false;
}

const privateChat = z.object({
  id: z.int().positive(),
  type: z.literal("private"),
  username: z.string().max(64).optional(),
});
const updateInput = z.object({
  update_id: z.int().nonnegative(),
  message: z
    .object({
      chat: privateChat,
      text: z.string().trim().min(1).max(500),
      from: z.object({ language_code: z.string().max(20).optional() }).optional(),
      reply_to_message: z
        .object({
          date: z.int().positive().optional(),
          from: z.object({ id: z.int().positive(), is_bot: z.boolean() }).optional(),
          text: z.string().max(4096).optional(),
        })
        .optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string().min(1).max(64),
      data: callbackInput,
      message: z.object({ chat: privateChat, message_id: z.int().positive() }),
      from: z.object({ id: z.int().positive() }),
    })
    .optional(),
});

const main = (text: string, lang: string): TelegramReply => ({ text, markup: mainKeyboard(lang) });
const missing = (lang: string) => main(t("telegram.invalid", {}, lang), lang);

async function markedList(
  userId: number,
  kind: TelegramList,
  lang: string,
  page: number,
  id?: number,
) {
  const { today } = await getTargetContext(userId);
  const habit = kind === "habit";
  let feedback: string | undefined;
  if (id !== undefined) {
    const marked = habit
      ? await setHabitMark(userId, id, today, true)
      : await setSupplementMark(userId, id, today, true);
    feedback = t(marked ? "telegram.menu.marked" : "telegram.invalid", {}, lang);
  }
  const choices = habit
    ? await listHabits(userId, today, today)
    : await listSupplements(userId, today);
  return listView(lang, kind, choices, page, feedback);
}

async function commandReply(userId: number, text: string, lang: string): Promise<TelegramReply> {
  const [command, ...args] = text.split(/\s+/);
  if (command === "/start" || command === "/menu") return menuView(lang, "menu");
  if (command === "/help") return main(t("telegram.commands", {}, lang), lang);
  if ((command === "/weight" || command === "/sleep") && !args.length)
    return promptInput(lang, command === "/weight" ? "weight" : "sleep");
  if ((command === "/habit" || command === "/supplement") && !args.length)
    return markedList(userId, command === "/habit" ? "habit" : "supplement", lang, 0);
  const { today } = await getTargetContext(userId);
  const given = Number(args[0]?.replace(",", "."));
  switch (command) {
    case "/save": {
      const current = recentDrafts.get(userId);
      if (!current || args[0] !== current.id || current.expiry <= Date.now())
        return main(t("telegram.expiredDraft", {}, lang), lang);
      await addQuickEntry(
        userId,
        { ...current.value, logged_on: today, meal_slot: "snack" },
        current.id,
        "ai",
      );
      if (recentDrafts.get(userId) === current) recentDrafts.delete(userId);
      return main(t("suiteProfile.saved", {}, lang), lang);
    }
    case "/today": {
      const [food, water, sleep] = await Promise.all([
        getFoodDiaryDay(userId, today, today),
        getWaterDay(userId, today, today),
        getSleep(userId, today),
      ]);
      const date = new Intl.DateTimeFormat(lang, {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      }).format(new Date(today));
      const nutrition =
        food.mode === "normal"
          ? t(
              "telegram.menu.foodSummary",
              {
                kcal: food.totals.kcal,
                protein: food.totals.protein_g,
                carbs: food.totals.carbs_g,
                fat: food.totals.fat_g,
              },
              lang,
            )
          : t(`foodDiary.modes.${food.mode}`, {}, lang);
      const lines = [
        t("telegram.menu.todayTitle", { date }, lang),
        `🍽 ${nutrition}`,
        t("telegram.menu.waterSummary", { amount: water.total_ml }, lang),
        sleep
          ? t("telegram.menu.sleepSummary", { amount: sleep.duration_min }, lang)
          : t("telegram.menu.noSleep", {}, lang),
      ];
      return main(lines.join("\n\n"), lang);
    }
    case "/week": {
      const summary = await getReport(userId, addDays(today, -6), today);
      return main(
        t(
          "telegram.menu.weekSummary",
          {
            logs: summary.summary.logged_days,
            workouts: summary.summary.workouts,
          },
          lang,
        ),
        lang,
      );
    }
    case "/workouts": {
      const [calendar, activities] = await Promise.all([
        getCalendar(userId, today, today, today),
        listActivity(userId, today, today),
      ]);
      const planned = calendar.scheduled
        .filter(({ status }) => status === "planned")
        .map(({ name }) => name);
      const completed = [
        ...calendar.sessions.map(({ name }) => name),
        ...activities.map((activity) =>
          t(
            "telegram.menu.activityEntry",
            {
              name: t(`activity.kinds.${activity.kind}`, {}, lang),
              minutes: activity.duration_min,
            },
            lang,
          ),
        ),
      ];
      const section = (key: string, items: string[]) =>
        items.length
          ? [
              t(key, {}, lang),
              ...items.slice(0, 7).map((name) => `• ${name}`),
              ...(items.length > 7
                ? [t("telegram.menu.moreWorkouts", { count: items.length - 7 }, lang)]
                : []),
            ].join("\n")
          : "";
      const breakdown = [
        section("telegram.menu.workoutsPlanned", planned),
        section("telegram.menu.workoutsCompleted", completed),
      ].filter(Boolean);
      const text = [
        `🏋️ ${t("experience.workoutsToday", {}, lang)}`,
        ...(breakdown.length ? breakdown : [t("telegram.menu.noWorkouts", {}, lang)]),
      ].join("\n\n");
      return workoutsView(lang, text);
    }
    case "/water": {
      const amount = args.length ? given : 250;
      if (!Number.isInteger(amount) || amount < 1 || amount > 5000) {
        return promptInput(lang, "water");
      }
      await addWater(userId, today, amount, undefined, "bot");
      return main(t("telegram.menu.waterSaved", { amount }, lang), lang);
    }
    case "/weight":
      if (!Number.isFinite(given) || given < 20 || given > 500) return missing(lang);
      await saveWeight(userId, { measured_on: today, weight_kg: given }, today);
      return main(t("telegram.menu.weightSaved", { amount: given }, lang), lang);
    case "/sleep": {
      if (!Number.isInteger(given) || given < 1 || given > 1440) return missing(lang);
      const saved = await addSleepDuration(userId, today, given);
      return saved
        ? main(t("telegram.menu.sleepSaved", { amount: given }, lang), lang)
        : sleepAlreadyLogged(lang, today);
    }
    case "/habit":
    case "/supplement": {
      if (!Number.isSafeInteger(given) || given < 1) return missing(lang);
      return markedList(userId, command === "/habit" ? "habit" : "supplement", lang, 0, given);
    }
    default: {
      if (text.startsWith("/") || text.length < 2 || text.length > 100)
        return main(t("telegram.commands", {}, lang), lang);
      const directory = await searchOff(text, lang).then(
        (matches) =>
          matches
            .slice(0, 5)
            .map((item) => `${item.name} · ${item.barcode}`)
            .join("\n") || t("telegram.empty", {}, lang),
        () => t("foodCatalog.offUnavailable", {}, lang),
      );
      const estimate = await makeFoodDraft(userId, text);
      if (!estimate) return main(directory, lang);
      const now = Date.now();
      for (const [id, pending] of recentDrafts) {
        if (pending.expiry <= now) recentDrafts.delete(id);
      }
      if (recentDrafts.size >= 1000 && !recentDrafts.has(userId)) return main(directory, lang);
      const id = randomUUID();
      recentDrafts.set(userId, { id, expiry: now + 5 * 60_000, value: estimate });
      return {
        text: `${directory}\n\n${t("telegram.draft", { name: estimate.name, kcal: estimate.kcal }, lang)}`,
        markup: {
          inline_keyboard: [
            [
              {
                text: t("telegram.saveDraft", {}, lang),
                callback_data: `save:${id}`,
                style: "success",
              },
            ],
            [{ text: t("telegram.menu.back", {}, lang), callback_data: "nav:menu" }],
          ],
        },
      };
    }
  }
}

async function callbackReply(userId: number, data: string, lang: string) {
  const [action, value, argument, page] = data.split(":");
  switch (action) {
    case "nav": {
      if (value === "water") return promptInput(lang, "water");
      const view = value as TelegramView;
      return view === "today" || view === "week" || view === "workouts"
        ? commandReply(userId, `/${view}`, lang)
        : menuView(lang, view);
    }
    case "prompt":
      return promptInput(lang, value as TelegramInput);
    case "water":
      return promptInput(lang, "water");
    case "list":
      return markedList(userId, value as TelegramList, lang, Number(argument));
    case "mark":
      return markedList(userId, value as TelegramList, lang, Number(page), Number(argument));
    default:
      return commandReply(userId, `/save ${value}`, lang);
  }
}

export async function handleTelegramUpdate(
  update: unknown,
  send = sendMessage,
  callbacks = callbackTransport,
) {
  const parsed = updateInput.safeParse(update);
  if (!parsed.success) return;
  const { message, callback_query: callback } = parsed.data;
  const chat = message?.chat ?? callback?.message.chat;
  if (!chat || (callback && callback.from.id !== chat.id)) return;
  const chatId = String(chat.id);
  const stateKey = `telegram:seen:${env.TELEGRAM_BOT_USERNAME ?? "fixture"}:${parsed.data.update_id}`;
  try {
    await db.insert(notificationState).values({ stateKey, valueJson: "true" });
  } catch (error) {
    if (isUniqueViolation(error)) return;
    throw error;
  }
  const linking = /^\/start ([A-Za-z0-9_-]{24})$/.exec(message?.text ?? "");
  const fromLanguage = message?.from?.language_code;
  const fallbackLanguage =
    fromLanguage && !fromLanguage.toLowerCase().startsWith("ru") ? "en" : "ru";
  if (linking) {
    const userId = await connectChat(linking[1], chatId, chat.username ?? null);
    if (!userId) {
      const reply = settingsReply(
        fallbackLanguage,
        t("telegram.linkInvalid", {}, fallbackLanguage),
      );
      await send(chatId, reply.text, reply.markup);
      return;
    }
    const [user] = await db
      .select({ language: users.language })
      .from(users)
      .where(eq(users.id, userId));
    const lang = user?.language === "en" ? "en" : "ru";
    await send(
      chatId,
      `${t("telegram.linked", {}, lang)}\n\n${menuView(lang, "menu").text}`,
      mainKeyboard(lang),
    );
    return;
  }
  const [link] = await db
    .select({ userId: telegramLinks.userId, language: users.language })
    .from(telegramLinks)
    .innerJoin(users, eq(users.id, telegramLinks.userId))
    .where(eq(telegramLinks.chatId, chatId));
  if (callback) await callbacks.acknowledge(callback.id);
  if (!link) {
    if (callback || /^\/(?:start|menu|help)(?:\s|$)/.test(message?.text ?? "")) {
      const reply = settingsReply(
        fallbackLanguage,
        t("telegram.linkInvalid", {}, fallbackLanguage),
      );
      await send(chatId, reply.text, reply.markup);
    }
    return;
  }
  const lang = link.language === "en" ? "en" : "ru";
  if (callback) {
    const reply = await callbackReply(link.userId, callback.data, lang);
    if (
      !reply.navigation ||
      !reply.markup ||
      !("inline_keyboard" in reply.markup) ||
      !(await callbacks.edit(chatId, callback.message.message_id, reply))
    )
      await send(chatId, reply.text, reply.markup);
    return;
  }
  if (!message) return;
  const previous = message.reply_to_message;
  const botId = Number(env.TELEGRAM_BOT_TOKEN?.split(":")[0]);
  const field =
    previous?.from?.is_bot && previous.from.id === botId
      ? inputFromPrompt(previous.text, lang)
      : undefined;
  const replyText = message.text;
  const action = mainKeyboardAction(replyText, lang);
  let reply: TelegramReply;
  if (action) {
    reply = await callbackReply(link.userId, action, lang);
  } else if (field && previous?.date && Date.now() - previous.date * 1000 > 10 * 60_000) {
    reply = main(t("telegram.menu.promptExpired", {}, lang), lang);
  } else if (field && field !== "food" && !/^\d+(?:[.,]\d+)?$/.test(replyText)) {
    reply = field === "water" ? promptInput(lang, "water") : missing(lang);
  } else {
    reply = await commandReply(
      link.userId,
      field && field !== "food" ? `/${field} ${replyText}` : replyText,
      lang,
    );
  }
  await send(chatId, reply.text, reply.markup);
}

export function acceptsTelegramWebhook(secret: string | null) {
  if (!telegramConfigured || !env.TELEGRAM_WEBHOOK_SECRET || !secret) return false;
  return timingSafeEqual(
    Buffer.from(digest(secret)),
    Buffer.from(digest(env.TELEGRAM_WEBHOOK_SECRET)),
  );
}

let lastPrune = 0;
let pollingStarted = false;

async function pollTelegram(shutdown: AbortSignal) {
  const release = await acquireDbLock("fitapp:telegram:poll", 0);
  try {
    const stateKey = `telegram:offset:${env.TELEGRAM_BOT_USERNAME}`;
    const [state] = await db
      .select({ offset: notificationState.valueJson })
      .from(notificationState)
      .where(eq(notificationState.stateKey, stateKey));
    const offset = Number(state?.offset ?? 0);
    const results = await telegramApi(
      "getUpdates",
      { offset, timeout: 35, limit: 50, allowed_updates: ["message", "callback_query"] },
      40_000,
      shutdown,
    );
    if (!Array.isArray(results)) return false;
    for (const update of results) {
      if (shutdown.aborted) break;
      const id = z.object({ update_id: z.int().nonnegative() }).safeParse(update);
      if (!id.success) continue;
      await handleTelegramUpdate(update);
      const set = { valueJson: String(id.data.update_id + 1), updatedAt: utcTimestamp() };
      await upsert(notificationState, { stateKey, ...set }, [notificationState.stateKey], set);
    }
    const now = Date.now();
    if (now - lastPrune >= 3_600_000) {
      await db
        .delete(notificationState)
        .where(
          and(
            like(notificationState.stateKey, "telegram:seen:%"),
            lt(notificationState.updatedAt, utcTimestamp(new Date(now - 3 * 86400_000))),
          ),
        );
      lastPrune = now;
    }
    return true;
  } finally {
    await release();
  }
}

export function startTelegramPolling() {
  if (!telegramConfigured || env.TELEGRAM_WEBHOOK_SECRET || pollingStarted) return;
  pollingStarted = true;
  const shutdown = new AbortController();
  async function run() {
    while (!shutdown.signal.aborted) {
      let delay = 5000;
      const start = Date.now();
      try {
        if (await pollTelegram(shutdown.signal)) delay = Math.max(0, 250 - (Date.now() - start));
      } catch (error) {
        if (!(error instanceof DbLockBusyError)) console.error("Telegram polling failed");
      }
      await sleep(delay, undefined, { signal: shutdown.signal, ref: false }).catch(() => undefined);
    }
  }
  const polling = run();
  if (process.env.NEXT_MANUAL_SIG_HANDLE === "1") {
    const stop = async (exitCode: number) => {
      if (shutdown.signal.aborted) return;
      shutdown.abort();
      await Promise.race([polling, sleep(8000)]);
      process.exit(exitCode);
    };
    process.once("SIGTERM", () => void stop(143));
    process.once("SIGINT", () => void stop(130));
  }
}
