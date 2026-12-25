import "server-only";

import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

/**
 * Supabase admin client using the secret key. Bypasses Row Level Security, so
 * use it only in trusted server-side code (route handlers, jobs, server actions).
 */
export function createSupabaseAdminClient() {
  return createClient(serverEnv.supabaseUrl(), serverEnv.supabaseSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
