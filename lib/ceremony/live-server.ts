import "server-only";
import { buildScript } from "@/lib/awards/server";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { INITIAL_CURSOR, projectPayload, transition, type LiveAction, type LiveCursor, type LivePayload, type LivePhase } from "./live-machine";
import type { Database } from "@/types/database";

type Ceremony = Database["public"]["Tables"]["ceremonies"]["Row"];

export type LiveView = { cursor: LiveCursor; payload: LivePayload; version: number; updatedAt: string };

export async function getLiveView(ceremony: Ceremony): Promise<LiveView> {
  const db = getAdminSupabase();
  let { data: row } = await db.from("ceremony_live_state").select("*").eq("ceremony_id", ceremony.id).maybeSingle();
  if (!row) {
    const { data } = await db.from("ceremony_live_state").upsert({ ceremony_id: ceremony.id }).select().single();
    row = data!;
  }
  const cursor: LiveCursor = { phase: row.phase as LivePhase, awardPosition: row.award_position, nomineeStep: row.nominee_step, paused: row.paused };
  const stored = row.payload as Partial<LivePayload>;
  const payload: LivePayload =
    stored && stored.phase
      ? (stored as LivePayload)
      : { phase: "lobby", paused: false, ceremony: { name: ceremony.name, edition: ceremony.edition, welcome: ceremony.welcome_message ?? "" } };
  return { cursor, payload, version: row.version, updatedAt: row.updated_at };
}

export class LiveError extends Error {
  constructor(message: string, public status = 400, public view?: LiveView) {
    super(message);
  }
}

/** Validates and applies a host action. The database row is the single source of truth. */
export async function applyLiveAction(ceremony: Ceremony, action: LiveAction, expectedVersion: number, actorId: string): Promise<LiveView> {
  if (!ceremony.awards_locked_at) throw new LiveError("Lock the awards before starting the ceremony.");
  if (ceremony.mode === "self_paced") throw new LiveError("This ceremony is self-paced. Switch the mode in Settings to host it live.");
  const db = getAdminSupabase();
  const current = await getLiveView(ceremony);
  if (current.version !== expectedVersion) throw new LiveError("The ceremony moved on — showing the latest state.", 409, current);

  const script = await buildScript(ceremony);
  const result = transition(current.cursor, action, script.awards.map((a) => a.nominees.length));
  if (!result.ok) throw new LiveError(result.error, 422, current);
  const next = result.cursor;
  const payload = projectPayload(script, next);
  const now = new Date().toISOString();

  const { data: updated, error } = await db
    .from("ceremony_live_state")
    .update({
      phase: next.phase,
      award_position: next.awardPosition,
      nominee_step: next.nomineeStep,
      paused: next.paused,
      payload: payload as never,
      version: current.version + 1,
      updated_by: actorId,
      updated_at: now,
    })
    .eq("ceremony_id", ceremony.id)
    .eq("version", expectedVersion)
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!updated) throw new LiveError("The ceremony moved on — showing the latest state.", 409, await getLiveView(ceremony));

  if (result.revealAward !== undefined) {
    const key = script.awards[result.revealAward]?.key;
    if (key) await db.from("award_categories").update({ revealed_at: now }).eq("ceremony_id", ceremony.id).eq("award_key", key).is("revealed_at", null);
  }
  if (action === "start") await db.from("ceremonies").update({ live_started_at: now, live_ended_at: null }).eq("id", ceremony.id);
  if (action === "end") await db.from("ceremonies").update({ live_ended_at: now }).eq("id", ceremony.id);
  await db.from("ceremony_events").insert({
    ceremony_id: ceremony.id,
    action,
    from_phase: current.cursor.phase,
    to_phase: next.phase,
    award_key: script.awards[next.awardPosition]?.key ?? null,
    actor_id: actorId,
  });

  return { cursor: next, payload, version: updated.version, updatedAt: updated.updated_at };
}

export { INITIAL_CURSOR };
