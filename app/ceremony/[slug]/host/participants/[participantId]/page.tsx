import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Badge } from "@/components/shared/badge";
import { Notice } from "@/components/shared/notice";
import { SourceBadge } from "@/components/shared/source-badge";
import { VerifyToggle } from "@/components/host/verify-toggle";
import { GENRE_LABELS, countryName } from "@/lib/awards/vocabulary";
import { loadHostPage } from "@/lib/ceremony/page-guards";
import { loadSubmission } from "@/lib/submissions/load";
import { getAdminSupabase } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Review submission", robots: { index: false } };

const STAT_LABELS = { listeningMinutes: "Minutes listened", artistPercentile: "Top-artist percentile", topSongStreams: "Plays of #1 song", topAlbum: "Top album" } as const;
const METHOD_LABELS = { link: "Share link", screenshot: "Screenshots", manual: "Manual entry" } as const;

export default async function ReviewSubmissionPage({ params }: { params: Promise<{ slug: string; participantId: string }> }) {
  const { slug, participantId } = await params;
  const { ceremony } = await loadHostPage(slug, `host/participants/${participantId}`);
  if (!/^[0-9a-f-]{36}$/.test(participantId)) notFound();
  // Scope the lookup to THIS ceremony so a host can't read another ceremony's participant.
  const { data: participant } = await getAdminSupabase().from("participants").select("*").eq("id", participantId).eq("ceremony_id", ceremony.id).maybeSingle();
  if (!participant) notFound();
  const s = await loadSubmission(participant.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={`/ceremony/${slug}/host`} className="inline-flex items-center gap-2 text-sm text-muted hover:text-snow"><ArrowLeft className="size-4" aria-hidden />All participants</Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl">{participant.display_name}</h2>
          {s ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone={s.status === "submitted" ? "success" : "ember"}>{s.status === "submitted" ? "Submitted" : "Draft"}</Badge>
              <Badge>{METHOD_LABELS[s.method]}</Badge>
              <Badge tone={s.wrapped_year === ceremony.edition ? "neutral" : "danger"}>Wrapped {s.wrapped_year}</Badge>
              {s.host_verified_at ? <Badge tone="gold">Verified by you</Badge> : null}
            </div>
          ) : null}
        </div>
        {s ? <VerifyToggle ceremonyId={ceremony.id} submissionId={s.id} verified={Boolean(s.host_verified_at)} disabled={Boolean(ceremony.awards_locked_at)} /> : null}
      </div>

      {!s ? (
        <Notice tone="info">{participant.display_name} hasn&apos;t started a submission yet.</Notice>
      ) : (
        <>
          {s.validation_warnings.length ? (
            <section className="panel border-ember/30 p-6">
              <h3 className="flex items-center gap-2 font-semibold text-ember"><AlertTriangle className="size-4" aria-hidden />Things to double-check</h3>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">{s.validation_warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            </section>
          ) : null}
          {s.source_url ? <p className="text-sm text-muted">Share link: <span className="break-all font-mono text-xs">{s.source_url}</span></p> : null}

          <section className="panel p-6">
            <h3 className="font-display text-2xl">Statistics</h3>
            <dl className="mt-4 divide-y divide-white/5">
              {(Object.keys(STAT_LABELS) as Array<keyof typeof STAT_LABELS>).map((k) => {
                const v = s.stats[k];
                return (
                  <div key={k} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <dt className="text-sm text-muted">{STAT_LABELS[k]}</dt>
                    <dd className="flex flex-wrap items-center gap-2">
                      {v ? (
                        <>
                          <span className="stat-number text-xl">{typeof v.value === "number" ? v.value.toLocaleString("en-US") : v.value}{k === "artistPercentile" ? "%" : ""}</span>
                          <SourceBadge source={v.source} />
                          {v.confidence !== undefined ? <span className="text-xs text-faint">OCR {Math.round(v.confidence * 100)}%</span> : null}
                        </>
                      ) : (
                        <span className="text-faint">{s.unavailable_fields.includes(k) ? "Not available" : "Not provided"}</span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="panel p-6">
              <h3 className="font-display text-2xl">Top artists</h3>
              {s.artists.length ? (
                <ol className="mt-4 space-y-3">
                  {s.artists.map(({ rank, source, artist }) => (
                    <li key={rank} className="flex gap-3">
                      <span className="stat-number w-6 text-gold">{rank}</span>
                      <div className="min-w-0">
                        <p className="font-medium">{artist.name}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <SourceBadge source={source} />
                          {artist.origin_country ? <Badge>{countryName(artist.origin_country)}</Badge> : null}
                          {artist.genres.map((g) => <Badge key={g}>{GENRE_LABELS[g as keyof typeof GENRE_LABELS] ?? g}</Badge>)}
                          {artist.metadata_conflict ? <Badge tone="danger">Conflicting details</Badge> : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-3 text-faint">{s.unavailable_fields.includes("topArtists") ? "Not available" : "None provided"}</p>}
            </section>
            <section className="panel p-6">
              <h3 className="font-display text-2xl">Top songs</h3>
              {s.tracks.length ? (
                <ol className="mt-4 space-y-3">
                  {s.tracks.map(({ rank, source, track, artistName }) => (
                    <li key={rank} className="flex gap-3">
                      <span className="stat-number w-6 text-gold">{rank}</span>
                      <div className="min-w-0">
                        <p className="font-medium">{track.title}{artistName ? <span className="text-muted"> — {artistName}</span> : null}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <SourceBadge source={source} />
                          {track.release_year ? <Badge>{track.release_year}</Badge> : null}
                          {track.is_bollywood !== null ? <Badge>{track.is_bollywood ? "Bollywood" : "Not Bollywood"}</Badge> : null}
                          {track.metadata_conflict ? <Badge tone="danger">Conflicting details</Badge> : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-3 text-faint">{s.unavailable_fields.includes("topTracks") ? "Not available" : "None provided"}</p>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
