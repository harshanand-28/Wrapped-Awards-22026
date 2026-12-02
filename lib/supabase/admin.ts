import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

let adminClient: ReturnType<typeof createClient<Database>> | undefined;

/**
 * Service-role client. BYPASSES RLS. Only call after the caller has been
 * authenticated and authorised (see lib/auth/guards.ts). Never import from
 * client code — the "server-only" import enforces this at build time.
 */
export function getAdminSupabase() {
  adminClient ??= createClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    serverEnv.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return adminClient;
}
