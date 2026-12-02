import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Database } from "@/types/database";

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export type DB = SupabaseClient<Database>;

export const admin: DB = createClient<Database>(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export function anonClient(): DB {
  return createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Creates a confirmed email user and returns a client signed in as them. */
export async function createEmailUser(label = "host") {
  const email = `${label}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = anonClient();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, password, client };
}

/** Anonymous participant session (how invited guests join without an account). */
export async function createAnonymousUser() {
  const client = anonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return { id: data.user!.id, client };
}

export async function createCeremony(hostId: string, overrides: Partial<Database["public"]["Tables"]["ceremonies"]["Insert"]> = {}) {
  const { data, error } = await admin
    .from("ceremonies")
    .insert({
      host_id: hostId,
      slug: `test-${randomUUID().slice(0, 8)}`,
      name: "Test Ceremony",
      results_share_key: randomUUID().replaceAll("-", ""),
      ...overrides,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function addParticipant(ceremonyId: string, userId: string, displayName: string) {
  const { data, error } = await admin
    .from("participants")
    .insert({ ceremony_id: ceremonyId, user_id: userId, display_name: displayName, consented_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function addSubmission(ceremonyId: string, participantId: string) {
  const { data, error } = await admin
    .from("submissions")
    .insert({
      ceremony_id: ceremonyId,
      participant_id: participantId,
      method: "manual",
      wrapped_year: 2026,
      consent_at: new Date().toISOString(),
      stats: { listeningMinutes: { value: 1000, source: "user_provided" } },
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}
