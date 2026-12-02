import "server-only";
import { z } from "zod";

/** Server-only secrets. Importing this from a Client Component fails the build. */
export const serverEnv = z
  .object({ SUPABASE_SERVICE_ROLE_KEY: z.string().min(20) })
  .parse({ SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY });
