import { DbLockBusyError } from "@/lib/db-lock";
import { isForeignKeyViolation, isUniqueViolation } from "@/lib/sql-errors";

export class StrengthError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 409) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function strengthError(error: unknown) {
  if (error instanceof StrengthError) return error;
  if (error instanceof DbLockBusyError || isUniqueViolation(error))
    return new StrengthError("strength.conflict");
  if (isForeignKeyViolation(error)) return new StrengthError("strength.inUse");
  throw error;
}
