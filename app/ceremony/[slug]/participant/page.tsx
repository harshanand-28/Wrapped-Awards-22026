import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Disc3, Mic2, PencilLine, Radio, Trophy } from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { Badge } from "@/components/shared/badge";
import { ButtonLink } from "@/components/shared/button";
import { Countdown } from "@/components/shared/countdown";
import { Notice } from "@/components/shared/notice";
import { StageBadge } from "@/components/dashboard/stage-badge";
import { LeaveCeremonyButton } from "@/components/participant/leave-button";
import { VotePanel } from "@/components/participant/vote-panel";
import { AWARD_DEFINITIONS, GROUP_LABELS } from "@/lib/awards/catalog";
import { loadParticipantPage } from "@/lib/ceremony/page-guards";
import { getServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your ceremony", robots: { index: false } };

export default async function ParticipantDashboard({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ joined?: string; saved?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const { user, ceremony, participant, isHost } = await loadParticipantPage(slug);

  // Read through RLS as the participant: only what they are allowed to see.
  const supabase = await getServerSupabase();
  const [{ data: submission }, { data: awards }, { data: nominations }] = await Promise.all([
    supabase.from("submissions").select("*").eq("participant_id", participant.id).maybeSingle(),
    supabase.from("award_categories").select("id, award_key, enabled, status, selection_mode").eq("ceremony_id", ceremony.id).order("sort_order"),
    supabase.from("nominations").select("award_id, participant_id, partner_participant_id, award_categories(award_key)").eq("ceremony_id", ceremony.id),
  ]);
  const { data: topArtists } = submission
    ? await supabase.from("submission_artists").select("rank, music_artists(name)").eq("submission_id", submission.id).order("rank").limit(5)
    : { data: [] };
  const { data: topTracks } = submission
    ? await supabase.from("submission_tracks").select("rank, music_tracks(title)").eq("submission_id", submission.id).order("rank").limit(5)
    : { data: [] };

  const enabled = new Set((awards ?? []).filter((a) => a.enabled).map((a) => a.award_key));
  const votingOpen = Boolean(ceremony.submissions_locked_at && !ceremony.awards_locked_at);
  const voteAwards = votingOpen ? (awards ?? []).filter((a) => a.enabled && a.selection_mode === "participant_vote") : [];
  const [{ data: myVotes }, { data: people }] = voteAwards.length
    ? await Promise.all([
        supabase.from("votes").select("award_id, nominee_participant_id").eq("voter_participant_id", participant.id),
        supabase.from("participants").select("id, display_name").eq("ceremony_id", ceremony.id).order("display_name"),
      ])
    : [{ data: [] }, { data: [] }];
  const lobbyOpen = Boolean(ceremony.awards_locked_at && ceremony.mode !== "self_paced" && !ceremony.live_started_at);
  const myNominations = (nominations ?? []).filter((n) => n.participant_id === participant.id || n.partner_participant_id === participant.id);
  const locked = Boolean(ceremony.submissions_locked_at);
  const isLive = Boolean(ceremony.live_started_at && !ceremony.live_ended_at);
  const published = Boolean(ceremony.results_published_at);
  const stats = (submission?.stats ?? {}) as Record<string, { value: number | string } | undefined>;

  return (
    <AppShell wide>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">Welcome, {participant.display_name}</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl">{ceremony.name}</h1>
          {ceremony.description ? <p className="mt-2 max-w-2xl text-muted">{ceremony.description}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StageBadge ceremony={ceremony} />
          {isHost ? <ButtonLink href={`/ceremony/${slug}/host`} variant="outline" size="sm">Host dashboard</ButtonLink> : null}
        </div>
      </div>

      {sp.joined ? <Notice tone="success" title="You're in!" className="mb-6">Next step: submit your Wrapped so the awards can be calculated.</Notice> : null}
      {sp.saved ? <Notice tone="success" className="mb-6">Your submission was saved.</Notice> : null}
      {user.isAnonymous ? (
        <Notice tone="info" className="mb-6">
          You joined as a guest on this device. <Link href={`/register?next=/ceremony/${slug}/participant&upgrade=1`} className="text-gold-light underline">Create an account</Link> to keep your awards and access them anywhere.
        </Notice>
      ) : null}

      {isLive ? (
        <div className="panel mb-8 flex flex-col items-start gap-4 border-pink/40 bg-energy/10 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Radio className="size-6 animate-pulse text-pink" aria-hidden /><p className="font-display text-2xl">The ceremony is live now</p></div>
          <ButtonLink href={`/ceremony/${slug}/live`} variant="energy" size="lg">Take your seat</ButtonLink>
        </div>
      ) : null}
      {lobbyOpen ? (
        <div className="panel mb-8 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-display text-2xl">The stage is set</p><p className="text-sm text-muted">Join the lobby — the show starts when the host is ready.</p></div>
          <ButtonLink href={`/ceremony/${slug}/live`} variant="outline" size="lg">Enter the lobby</ButtonLink>
        </div>
      ) : null}
      {voteAwards.length ? (
        <div className="mb-8">
          <VotePanel
            ceremonyId={ceremony.id}
            candidates={(people ?? []).filter((p) => p.id !== participant.id).map((p) => ({ id: p.id, name: p.display_name }))}
            ballots={voteAwards.map((a) => {
              const def = AWARD_DEFINITIONS.find((d) => d.key === a.award_key)!;
              return { key: a.award_key, name: def.name, description: def.description, current: myVotes?.find((v) => v.award_id === a.id)?.nominee_participant_id ?? null };
            })}
          />
        </div>
      ) : null}
      {published ? (
        <div className="panel mb-8 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Trophy className="size-6 text-gold" aria-hidden /><p className="font-display text-2xl">The results are in</p></div>
          <ButtonLink href={`/ceremony/${slug}/results`} size="lg">View the Hall of Fame</ButtonLink>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="sub-heading" className="panel p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <h2 id="sub-heading" className="font-display text-2xl">Your Wrapped</h2>
            {submission?.status === "submitted" ? <Badge tone="success"><CheckCircle2 className="size-3" aria-hidden />Submitted</Badge> : submission ? <Badge tone="ember">Draft</Badge> : <Badge>Not started</Badge>}
          </div>
          {submission ? (
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm text-muted"><Mic2 className="size-4 text-pink" aria-hidden />Top artists</h3>
                {topArtists?.length ? (
                  <ol className="space-y-1">{topArtists.map((a) => <li key={a.rank} className="truncate"><span className="stat-number mr-2 text-gold">{a.rank}</span>{a.music_artists?.name}</li>)}</ol>
                ) : <p className="text-sm text-faint">Not available</p>}
              </div>
              <div>
                <h3 className="mb-2 flex items-center gap-2 text-sm text-muted"><Disc3 className="size-4 text-ember" aria-hidden />Top songs</h3>
                {topTracks?.length ? (
                  <ol className="space-y-1">{topTracks.map((t) => <li key={t.rank} className="truncate"><span className="stat-number mr-2 text-gold">{t.rank}</span>{t.music_tracks?.title}</li>)}</ol>
                ) : <p className="text-sm text-faint">Not available</p>}
              </div>
              <dl className="grid grid-cols-2 gap-4 sm:col-span-2">
                <div><dt className="text-xs text-faint">Minutes listened</dt><dd className="stat-number text-2xl">{typeof stats.listeningMinutes?.value === "number" ? stats.listeningMinutes.value.toLocaleString() : "—"}</dd></div>
                <div><dt className="text-xs text-faint">Top-artist percentile</dt><dd className="stat-number text-2xl">{stats.artistPercentile ? `Top ${stats.artistPercentile.value}%` : "—"}</dd></div>
              </dl>
            </div>
          ) : (
            <p className="mt-4 text-muted">Add your top artists, songs and listening stats from your {ceremony.edition} Wrapped — by screenshot, link or typing them in.</p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {locked ? (
              <p className="flex items-center gap-2 text-sm text-faint"><Clock className="size-4" aria-hidden />Submissions are locked by the host.</p>
            ) : (
              <ButtonLink href={`/ceremony/${slug}/participant/submit`} icon={<PencilLine className="size-4" />}>{submission ? "Edit submission" : "Submit your Wrapped"}</ButtonLink>
            )}
          </div>
        </section>

        <aside className="space-y-6">
          {ceremony.scheduled_at && !isLive && !published ? (
            <section className="panel p-6"><h2 className="sr-only">Countdown</h2><Countdown to={ceremony.scheduled_at} label="Ceremony" /></section>
          ) : null}
          {ceremony.submission_deadline && !locked ? (
            <section className="panel p-6"><h2 className="sr-only">Submission deadline</h2><Countdown to={ceremony.submission_deadline} label="Submissions close" /></section>
          ) : null}
          {myNominations.length ? (
            <section className="panel border-gold/40 p-6">
              <h2 className="font-display text-xl">You&apos;re nominated!</h2>
              <ul className="mt-3 space-y-1 text-gold-light">
                {myNominations.map((n) => <li key={n.award_id}>{AWARD_DEFINITIONS.find((d) => d.key === n.award_categories?.award_key)?.name}</li>)}
              </ul>
              <p className="mt-3 text-xs text-faint">Winners are revealed at the ceremony.</p>
            </section>
          ) : null}
        </aside>
      </div>

      <section aria-labelledby="awards-heading" className="mt-12">
        <h2 id="awards-heading" className="font-display text-3xl">Tonight&apos;s categories</h2>
        <p className="mt-1 text-muted">Calculated by the app from submitted data — or chosen by the host or the group for the honorary ones.</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AWARD_DEFINITIONS.filter((d) => enabled.has(d.key)).map((d) => (
            <li key={d.key} className="panel p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-gold">{GROUP_LABELS[d.group]}</p>
              <p className="mt-2 font-display text-xl">{d.name}</p>
              <p className="mt-1 text-sm text-muted">{d.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-12 border-t border-white/10 pt-6"><LeaveCeremonyButton ceremonyId={ceremony.id} /></div>
    </AppShell>
  );
}
