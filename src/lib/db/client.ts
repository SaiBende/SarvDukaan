import "server-only";

import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Server-side Supabase client used by the database repositories. */
export type DbClient = ReturnType<typeof createSupabaseAdminClient>;

export interface DbErrorLike {
  code?: string | null;
  message: string;
  details?: string | null;
  hint?: string | null;
}

/** Postgres `unique_violation`, also returned by PostgREST for duplicate keys. */
export function isUniqueViolation(error: DbErrorLike | null | undefined): boolean {
  return error?.code === "23505";
}

export function describeDbError(error: DbErrorLike): string {
  return error.code ? `${error.message} (${error.code})` : error.message;
}

export function dbError(operation: string, error: DbErrorLike | null | undefined): Error {
  const detail = error ? describeDbError(error) : "unknown error";
  return new Error(`${operation}: ${detail}`, error ? { cause: error } : undefined);
}
