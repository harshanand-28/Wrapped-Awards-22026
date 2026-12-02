import "server-only";
import { getAdminSupabase } from "@/lib/supabase/admin";

/** All ceremonies a user hosts or participates in. Caller passes the verified user id. */
export async function listMyCeremonies(userId: string) {
  const db = getAdminSupabase();
  const [{ data: hosted }, { data: joined }] = await Promise.all([
    db.from("ceremonies").select("*, participants(count)").eq("host_id", userId).order("created_at", { ascending: false }),
    db.from("participants").select("id, display_name, ceremonies!inner(*)").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  const hostedIds = new Set((hosted ?? []).map((c) => c.id));
  return {
    hosted: (hosted ?? []).map((c) => ({ ...c, participantCount: (c.participants as unknown as Array<{ count: number }>)[0]?.count ?? 0 })),
    joined: (joined ?? []).filter((p) => !hostedIds.has(p.ceremonies.id)).map((p) => ({ participantName: p.display_name, ceremony: p.ceremonies })),
  };
}

export type HostParticipantRow = Awaited<ReturnType<typeof getHostOverview>>["participants"][number];

/** Everything the host dashboard needs. Caller MUST have verified host access. */
export async function getHostOverview(ceremonyId: string) {
  const db = getAdminSupabase();
  const [{ data: participants }, { data: submissions }, { data: awards }] = await Promise.all([
    db.from("participants").select("*").eq("ceremony_id", ceremonyId).order("created_at"),
    db.from("submissions").select("id, participant_id, status, method, submitted_at, updated_at, validation_warnings, host_verified_at").eq("ceremony_id", ceremonyId),
    db.from("award_categories").select("*").eq("ceremony_id", ceremonyId).order("sort_order"),
  ]);
  const byParticipant = new Map((submissions ?? []).map((s) => [s.participant_id, s]));
  const rows = (participants ?? []).map((p) => ({ ...p, submission: byParticipant.get(p.id) ?? null }));
  const submitted = rows.filter((r) => r.submission?.status === "submitted").length;
  const warnings = rows.reduce((n, r) => n + (r.submission?.validation_warnings.length ?? 0), 0);
  return { participants: rows, submitted, warnings, awards: awards ?? [] };
}
