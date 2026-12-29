import type { NextRequest } from "next/server";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";
import { getUserLang } from "@/lib/session";
import { strengthError } from "./errors";

type Scope = Parameters<Parameters<typeof wellbeingRoute>[0]>[0];
type StrengthScope = Scope & { locale: "en" | "ru" };

export function strengthRoute<P = unknown>(
  handler: (scope: StrengthScope, request: NextRequest, context: P) => Promise<Response>,
) {
  return wellbeingRoute<P>(async (scope, request, context) => {
    const locale = (await getUserLang(scope.userId)) === "ru" ? "ru" : "en";
    try {
      return await handler({ ...scope, locale }, request, context);
    } catch (error) {
      const fault = strengthError(error);
      return scope.error(fault.code, fault.status);
    }
  });
}
