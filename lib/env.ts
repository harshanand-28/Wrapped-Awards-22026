import { z } from "zod";

/**
 * Public environment variables. These are inlined into the browser bundle by
 * Next.js, so they must never contain secrets. Each is referenced explicitly
 * (not via dynamic access) so the bundler can inline them.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

export const publicEnv = publicSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});

export function appUrl(path = "/"): string {
  return new URL(path, publicEnv.NEXT_PUBLIC_APP_URL).toString();
}
