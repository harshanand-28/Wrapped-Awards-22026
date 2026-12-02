import "server-only";
import { artistKey, cleanDisplay, trackKey, trackTitleKey } from "@/lib/awards/normalize";
import { getAdminSupabase } from "@/lib/supabase/admin";
import type { SubmissionInput } from "@/lib/validation/submission";

type Db = ReturnType<typeof getAdminSupabase>;

type ArtistMeta = { originCountry: string | null; genres: string[] };
type TrackMeta = { releaseYear: number | null; isBollywood: boolean | null };

/**
 * Metadata merge policy for the shared, ceremony-scoped catalogue:
 *  - Host-verified rows are never changed by participants.
 *  - If no other submission references the row, the participant's values win
 *    (they're correcting their own entry).
 *  - Otherwise, empty fields are filled in, and disagreements are flagged
 *    (metadata_conflict) for the host to resolve, keeping the existing value.
 */
export function mergeMetadata<T extends Record<string, unknown>>(
  existing: T,
  incoming: Partial<T>,
  opts: { shared: boolean; hostVerified: boolean },
): { next: T; conflict: boolean; changed: boolean } {
  if (opts.hostVerified) return { next: existing, conflict: false, changed: false };
  const next = { ...existing };
  let conflict = false;
  let changed = false;
  for (const [k, v] of Object.entries(incoming) as Array<[keyof T, T[keyof T]]>) {
    const empty = (x: unknown) => x === null || x === undefined || (Array.isArray(x) && x.length === 0);
    if (empty(v)) continue;
    const cur = existing[k];
    const same = JSON.stringify(Array.isArray(cur) ? [...cur].sort() : cur) === JSON.stringify(Array.isArray(v) ? [...(v as unknown[])].sort() : v);
    if (same) continue;
    if (empty(cur) || !opts.shared) {
      next[k] = v;
      changed = true;
    } else {
      conflict = true;
    }
  }
  return { next, conflict, changed };
}

async function referencedElsewhere(db: Db, table: "submission_artists" | "submission_tracks", column: "artist_id" | "track_id", ids: string[], submissionId: string | null) {
  if (!ids.length) return new Set<string>();
  let q = db.from(table).select(column).in(column, ids);
  if (submissionId) q = q.neq("submission_id", submissionId);
  const { data } = await q;
  return new Set((data ?? []).map((r) => (r as unknown as Record<string, string>)[column]));
}

/** Finds or creates catalogue artists and applies metadata. Returns name_key → id. */
export async function upsertArtists(db: Db, ceremonyId: string, submissionId: string | null, artists: Array<{ name: string } & Partial<ArtistMeta>>) {
  const byKey = new Map<string, { name: string } & Partial<ArtistMeta>>();
  for (const a of artists) {
    const key = artistKey(a.name);
    if (key && !byKey.has(key)) byKey.set(key, a);
  }
  const keys = [...byKey.keys()];
  if (!keys.length) return new Map<string, string>();

  const { data: existing, error } = await db.from("music_artists").select("*").eq("ceremony_id", ceremonyId).in("name_key", keys);
  if (error) throw error;
  const ids = new Map((existing ?? []).map((r) => [r.name_key, r.id]));
  const shared = await referencedElsewhere(db, "submission_artists", "artist_id", (existing ?? []).map((r) => r.id), submissionId);

  for (const row of existing ?? []) {
    const incoming = byKey.get(row.name_key)!;
    const { next, conflict, changed } = mergeMetadata<ArtistMeta>(
      { originCountry: row.origin_country, genres: row.genres },
      { originCountry: incoming.originCountry ?? null, genres: incoming.genres ?? [] },
      { shared: shared.has(row.id), hostVerified: row.host_verified },
    );
    if (changed || (conflict && !row.metadata_conflict)) {
      await db
        .from("music_artists")
        .update({ origin_country: next.originCountry, genres: next.genres, metadata_source: "participant", metadata_conflict: row.metadata_conflict || conflict })
        .eq("id", row.id);
    }
  }

  const missing = keys.filter((k) => !ids.has(k));
  if (missing.length) {
    const { data: inserted, error: insErr } = await db
      .from("music_artists")
      .upsert(
        missing.map((k) => {
          const a = byKey.get(k)!;
          const hasMeta = Boolean(a.originCountry || a.genres?.length);
          return {
            ceremony_id: ceremonyId,
            name: cleanDisplay(a.name, 120),
            name_key: k,
            origin_country: a.originCountry ?? null,
            genres: a.genres ?? [],
            metadata_source: hasMeta ? ("participant" as const) : null,
          };
        }),
        { onConflict: "ceremony_id,name_key", ignoreDuplicates: false },
      )
      .select("id, name_key");
    if (insErr) throw insErr;
    for (const r of inserted ?? []) ids.set(r.name_key, r.id);
  }
  return ids;
}

/** Finds or creates catalogue tracks (linked to artists) and applies metadata. Returns track key → id. */
export async function upsertTracks(db: Db, ceremonyId: string, submissionId: string | null, tracks: SubmissionInput["topTracks"]) {
  const artistIds = await upsertArtists(
    db,
    ceremonyId,
    submissionId,
    tracks.filter((t) => t.artist).map((t) => ({ name: t.artist! })),
  );
  const byKey = new Map<string, SubmissionInput["topTracks"][number]>();
  for (const t of tracks) {
    const key = trackKey(t.title, t.artist);
    if (!byKey.has(key)) byKey.set(key, t);
  }
  const result = new Map<string, string>();
  if (!byKey.size) return result;

  const titleKeys = [...new Set([...byKey.values()].map((t) => trackTitleKey(t.title)))];
  const { data: existing, error } = await db.from("music_tracks").select("*").eq("ceremony_id", ceremonyId).in("title_key", titleKeys);
  if (error) throw error;
  const existingByKey = new Map((existing ?? []).map((r) => [`${r.title_key}::${r.artist_key}`, r]));
  const shared = await referencedElsewhere(db, "submission_tracks", "track_id", (existing ?? []).map((r) => r.id), submissionId);

  for (const [key, t] of byKey) {
    const row = existingByKey.get(key);
    const aKey = t.artist ? artistKey(t.artist) : "";
    if (row) {
      result.set(key, row.id);
      const { next, conflict, changed } = mergeMetadata<TrackMeta>(
        { releaseYear: row.release_year, isBollywood: row.is_bollywood },
        { releaseYear: t.releaseYear ?? null, isBollywood: t.isBollywood ?? null },
        { shared: shared.has(row.id), hostVerified: row.host_verified },
      );
      if (changed || (conflict && !row.metadata_conflict)) {
        await db
          .from("music_tracks")
          .update({ release_year: next.releaseYear, is_bollywood: next.isBollywood, metadata_source: "participant", metadata_conflict: row.metadata_conflict || conflict })
          .eq("id", row.id);
      }
      continue;
    }
    const hasMeta = t.releaseYear != null || t.isBollywood != null;
    const { data: inserted, error: insErr } = await db
      .from("music_tracks")
      .upsert(
        {
          ceremony_id: ceremonyId,
          title: cleanDisplay(t.title, 160),
          title_key: trackTitleKey(t.title),
          artist_key: aKey,
          artist_id: aKey ? artistIds.get(aKey) ?? null : null,
          release_year: t.releaseYear ?? null,
          is_bollywood: t.isBollywood ?? null,
          metadata_source: hasMeta ? "participant" : null,
        },
        { onConflict: "ceremony_id,title_key,artist_key" },
      )
      .select("id")
      .single();
    if (insErr) throw insErr;
    result.set(key, inserted.id);
  }
  return result;
}
