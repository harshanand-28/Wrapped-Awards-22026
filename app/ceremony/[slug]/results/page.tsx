import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Crown, Disc3, HeartHandshake, Mic2, MonitorPlay, Users } from "lucide-react";
import { AppShell } from "@/components/shared/app-shell";
import { ButtonLink } from "@/components/shared/button";
import { Notice } from "@/components/shared/notice";
import { Reveal } from "@/components/shared/reveal";
import { StageBackdrop } from "@/components/shared/stage-backdrop";
import { Trophy } from "@/components/shared/trophy";
import { AwardCard } from "@/components/awards/award-card";
import { CardActions } from "@/components/results/card-actions";
import { loadResults, resolveResultsAccess } from "@/lib/ceremony/results";
import { appUrl } from "@/lib/env";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ k?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { k } = await searchParams;
  const a = await resolveResultsAccess({ slug }, k);
  if (!a.allowed || !a.ceremony) return { title: "Results", robots: { index: false } };
  return {
    title: `${a.ceremony.name} — Hall of Fame`,
    description: "The winners of this year's Wrapped Awards.",
    robots: { index: a.ceremony.results_visibility === "public" && Boolean(a.published) },
  };
}

export default async function ResultsPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { k } = await searchParams;
  const access = await resolveResultsAccess({ slug }, k);
  if (!access.ceremony) notFound();
  const { ceremony, role } = access;

  if (!access.allowed) {
    if (role === "participant") {
      return (
        <AppShell>
          <Notice tone="info" title="The envelopes are still sealed">The host hasn&apos;t published the results yet.</Notice>
          <ButtonLink href={`/ceremony/${slug}/participant`} variant="outline" className="mt-6">Back to the ceremony</ButtonLink>
        </AppShell>
      );
    }
    if (!access.user && !k) redirect(`/login?next=/ceremony/${slug}/results`);
    notFound();
  }

  const isMember = role !== null;
  const { script, cardFor, profiles } = await loadResults(ceremony, isMember);
  const keyParam = ceremony.results_visibility === "link" ? `k=${ceremony.results_share_key}` : "";
  const withKey = (path: string) => (keyParam ? `${path}${path.includes("?") ? "&" : "?"}${keyParam}` : path);
  const shareUrl = appUrl(withKey(`/ceremony/${slug}/results`));
  const { finale } = script;

  return (
    <AppShell wide>
      {!access.published ? <Notice tone="warning" className="mb-6" title="Host preview">These results aren&apos;t published yet — only you can see this page.</Notice> : null}

      <section className="relative -mx-4 overflow-hidden px-4 py-16 text-center sm:-mx-6 sm:rounded-[2rem]">
        <StageBackdrop intensity="soft" />
        <div className="relative">
          <p className="eyebrow">Hall of Fame · Edition {ceremony.edition}</p>
          <h1 className="mt-4 font-display text-5xl sm:text-6xl">{ceremony.name}</h1>
          {finale.overall ? (
            <div className="mt-10 flex flex-col items-center">
              <Trophy className="h-32 w-auto animate-float" idPrefix="hof" />
              <p className="mt-6 text-sm uppercase tracking-[0.3em] text-gold-light">{finale.overall.basis === "musical_legend" ? "Musical Legend of the Year" : "Most decorated listener"}</p>
              <p className="mt-2 font-display text-5xl text-gold-foil animate-shimmer sm:text-6xl">{finale.overall.names.join(" & ")}</p>
            </div>
          ) : null}
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <ButtonLink href={withKey(`/ceremony/${slug}/awards`)} icon={<MonitorPlay className="size-4" />}>Walk through the awards</ButtonLink>
            {isMember ? <ButtonLink href={`/ceremony/${slug}`} variant="outline">Back to the ceremony</ButtonLink> : null}
          </div>
        </div>
      </section>

      <section aria-labelledby="winners-heading" className="mt-16">
        <h2 id="winners-heading" className="font-display text-4xl">The winners</h2>
        {script.awards.length === 0 ? <p className="mt-4 text-muted">No awards were presented.</p> : null}
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {script.awards.flatMap((a, ai) =>
            a.winners.map((w, wi) => {
              const card = cardFor(a.key, w.participantIds[0]);
              return (
                <Reveal key={`${a.key}-${wi}`} delay={(ai % 3) * 0.06}>
                  <AwardCard awardName={a.name.replace(/^The /, "")} winnerName={w.names.join(" & ")} commentary={w.commentary} ceremonyName={ceremony.name} edition={ceremony.edition} stat={w.scoreLabel && w.scoreLabel.length < 40 ? w.scoreLabel : undefined} tone={ai % 2 ? "energy" : "gold"} />
                  {card ? <CardActions pngUrl={withKey(`/api/cards/${card}`)} shareUrl={shareUrl} title={`${w.names.join(" & ")} — ${a.name}`} /> : null}
                  {a.nominees.length > 1 ? <p className="mt-1 text-center text-xs text-faint">Runner{a.nominees.length > 2 ? "s" : ""}-up: {a.nominees.filter((n) => !a.winners.some((x) => x.names.join() === n.names.join())).slice(0, 2).map((n) => n.names.join(" & ")).join(", ")}</p> : null}
                </Reveal>
              );
            }),
          )}
        </div>
      </section>

      <div className="mt-20 grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="board-heading" className="panel p-6">
          <h2 id="board-heading" className="flex items-center gap-2 font-display text-2xl"><Crown className="size-5 text-gold" aria-hidden />Leaderboard</h2>
          <ol className="mt-4 space-y-3">
            {finale.leaderboard.map((r) => (
              <li key={r.name}>
                <div className="flex items-center justify-between"><span><span className="stat-number mr-3 text-gold">{1 + finale.leaderboard.filter((x) => x.wins > r.wins).length}</span>{r.name}</span><span className="stat-number text-xl">{r.wins}</span></div>
                <p className="ml-7 text-xs text-faint">{r.awards.join(" · ")}</p>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="shared-heading" className="panel p-6">
          <h2 id="shared-heading" className="flex items-center gap-2 font-display text-2xl"><Users className="size-5 text-pink" aria-hidden />Shared favourites</h2>
          <h3 className="mt-4 flex items-center gap-2 text-sm text-muted"><Mic2 className="size-4" aria-hidden />Most shared artists</h3>
          {finale.stats.mostSharedArtists.length ? (
            <ul className="mt-2 space-y-1">{finale.stats.mostSharedArtists.map((a) => <li key={a.label} className="flex justify-between gap-3"><span className="truncate">{a.label}</span><span className="text-faint">{a.count} people</span></li>)}</ul>
          ) : <p className="mt-2 text-sm text-faint">No artist appeared on more than one list.</p>}
          <h3 className="mt-5 flex items-center gap-2 text-sm text-muted"><Disc3 className="size-4" aria-hidden />Most shared songs</h3>
          {finale.stats.mostSharedSongs.length ? (
            <ul className="mt-2 space-y-1">{finale.stats.mostSharedSongs.map((s) => <li key={s.label} className="flex justify-between gap-3"><span className="truncate">{s.label}</span><span className="text-faint">{s.count} people</span></li>)}</ul>
          ) : <p className="mt-2 text-sm text-faint">No song appeared on more than one list.</p>}
        </section>
        <section aria-labelledby="compat-heading" className="panel p-6">
          <h2 id="compat-heading" className="flex items-center gap-2 font-display text-2xl"><HeartHandshake className="size-5 text-ember" aria-hidden />Musical similarity</h2>
          <p className="mt-1 text-xs text-faint">Overlap of top artists and songs (Jaccard). Taste, not friendship!</p>
          {finale.stats.topPairs.length ? (
            <ol className="mt-4 space-y-2">{finale.stats.topPairs.map((p, i) => <li key={p.names.join()} className="flex justify-between gap-3"><span><span className="stat-number mr-2 text-gold">{i + 1}</span>{p.names.join(" & ")}</span><span className="stat-number">{p.similarity}%</span></li>)}</ol>
          ) : <p className="mt-4 text-sm text-faint">Not enough comparable lists.</p>}
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
            <div><dt className="text-xs text-faint">Listeners</dt><dd className="stat-number text-3xl">{finale.stats.submitted}</dd></div>
            <div><dt className="text-xs text-faint">Minutes reported</dt><dd className="stat-number text-3xl">{finale.stats.totalMinutes.toLocaleString("en-US")}</dd></div>
          </dl>
        </section>
      </div>

      {profiles.length ? (
        <section aria-labelledby="profiles-heading" className="mt-16">
          <h2 id="profiles-heading" className="font-display text-4xl">The listeners</h2>
          <p className="mt-1 text-sm text-muted">Visible to ceremony members only.</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((p) => (
              <li key={p.id} className="panel p-5">
                <p className="font-display text-2xl">{p.name}</p>
                {p.wins.length ? <p className="mt-1 text-xs text-gold-light">{p.wins.length} award{p.wins.length > 1 ? "s" : ""} · {p.wins.join(", ")}</p> : null}
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-xs text-faint">Top artists</p><ol className="mt-1 space-y-0.5">{p.artists.length ? p.artists.map((a) => <li key={a} className="truncate">{a}</li>) : <li className="text-faint">—</li>}</ol></div>
                  <div><p className="text-xs text-faint">Top songs</p><ol className="mt-1 space-y-0.5">{p.songs.length ? p.songs.map((s) => <li key={s} className="truncate">{s}</li>) : <li className="text-faint">—</li>}</ol></div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="mt-16 text-center text-xs text-faint">
        Awards are calculated by deterministic rules from data participants submitted and confirmed. Honorary awards are chosen by the host or the group. <Link href="/privacy" className="underline">How we handle data</Link>
      </p>
    </AppShell>
  );
}
