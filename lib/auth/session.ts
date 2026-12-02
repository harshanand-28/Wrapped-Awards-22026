import "server-only";
import { cache } from "react";
import { getServerSupabase } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string | null;
  isAnonymous: boolean;
};

/**
 * The verified current user for this request (or null). Uses auth.getUser(),
 * which validates the session with Supabase Auth rather than trusting the cookie.
 * Memoised per request with React cache().
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    isAnonymous: Boolean(data.user.is_anonymous),
  };
});
