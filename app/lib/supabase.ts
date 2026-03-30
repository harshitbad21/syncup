"use client";

import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

let _client: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Shared browser singleton.
 * `createBrowserClient` persists auth state via cookies in the browser.
 */
export function createClient() {
  if (!_client) _client = createBrowserClient(supabaseUrl, supabaseAnonKey);
  return _client;
}

// Convenience named export so callers can do `import { supabase } ...`.
export const supabase = createClient();
