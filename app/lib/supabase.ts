import { createClient as _createSupabaseClient } from "@supabase/supabase-js";

/**
 * Singleton browser Supabase client.
 *
 * Why singleton?
 *   Supabase attaches auth state listeners to the client instance.
 *   If you create a new client on every render, you get N duplicate
 *   listeners and subtle stale-session bugs.
 *
 * Why @supabase/supabase-js instead of @supabase/ssr?
 *   @supabase/ssr pulls in Node.js cookie utilities that webpack cannot
 *   resolve in the browser bundle → "__webpack_modules__[moduleId] is not
 *   a function". For client-only auth (which is all we need here) the
 *   base package is correct and stable.
 */
let _client: ReturnType<typeof _createSupabaseClient> | null = null;

export function createClient() {
  if (!_client) {
    _client = _createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return _client;
}
