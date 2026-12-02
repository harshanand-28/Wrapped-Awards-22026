import "server-only";
import { getAdminSupabase } from "@/lib/supabase/admin";
import type { DataSource } from "@/lib/awards/types";

export type LoadedSubmission = NonNullable<Awaited<ReturnType<typeof loadSubmission>>>;

/** Full submission with catalogue metadata. Caller MUST have authorised access to this participant. */
export async function loadSubmission(participantId: string) {
  const db = getAdminSupabase();
  const { data: s } = await db.from("submissions").select("*").eq("participant_id", participantId).maybeSingle();
  if (!s) return null;
  const [{ data: artists }, { data: tracks }] = await Promise.all([
    db.from("submission_artists").select("rank, source, music_artists(*)").eq("submission_id", s.id).order("rank"),
    db.from("submission_tracks").select("rank, source, music_tracks(*, music_artists(name))").eq("submission_id", s.id).order("rank"),
  ]);
  return {
    ...s,
    method: s.method as "link" | "screenshot" | "manual",
    status: s.status as "draft" | "submitted",
    stats: s.stats as Partial<Record<"listeningMinutes" | "artistPercentile" | "topSongStreams" | "topAlbum", { value: number | string; source: DataSource; confidence?: number }>>,
    artists: (artists ?? []).flatMap((a) => (a.music_artists ? [{ rank: a.rank, source: a.source as DataSource, artist: a.music_artists }] : [])),
    tracks: (tracks ?? []).flatMap((t) => (t.music_tracks ? [{ rank: t.rank, source: t.source as DataSource, track: t.music_tracks, artistName: t.music_tracks.music_artists?.name ?? null }] : [])),
  };
}
