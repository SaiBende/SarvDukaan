import { createClient } from "@supabase/supabase-js";

/**
 * Browser-safe Supabase client using the publishable key.
 * All access is governed by Row Level Security policies.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error("Supabase public environment variables are not configured");
  }

  return createClient(url, publishableKey);
}
