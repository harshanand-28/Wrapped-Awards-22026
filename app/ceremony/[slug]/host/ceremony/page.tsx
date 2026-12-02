import type { Metadata } from "next";
import { Globe, MonitorPlay, Radio } from "lucide-react";
import { ActionButton } from "@/components/shared/action-button";
import { ButtonLink } from "@/components/shared/button";
import { CopyField } from "@/components/shared/copy-field";
import { Notice } from "@/components/shared/notice";
import { setResultsPublishedAction } from "@/lib/awards/actions";
import { loadHostPage } from "@/lib/ceremony/page-guards";
import { appUrl } from "@/lib/env";

export const metadata: Metadata = { title: "Run the ceremony", robots: { index: false } };

export default async function HostCeremonyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ceremony } = await loadHostPage(slug, "host/ceremony");
  const locked = Boolean(ceremony.awards_locked_at);
  const live = ceremony.mode !== "self_paced";
  const isLive = Boolean(ceremony.live_started_at && !ceremony.live_ended_at);
  const published = Boolean(ceremony.results_published_at);
  const resultsUrl = appUrl(`/ceremony/${slug}/results${ceremony.results_visibility === "link" ? `?k=${ceremony.results_share_key}` : ""}`);

  if (!locked) {
    return <Notice tone="info" title="Not quite showtime">Lock the awards on the Awards tab first. Then you can go live or publish the results here.</Notice>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {live ? (
        <section className="panel relative overflow-hidden p-8">
          <div aria-hidden className="absolute -right-10 -top-10 size-48 rounded-full bg-pink/20 blur-3xl" />
          <Radio className="size-7 text-pink" aria-hidden />
          <h2 className="mt-4 font-display text-3xl">Live ceremony</h2>
          <p className="mt-2 text-muted">
            Open the stage on a big screen and share it with the room — or everyone can follow on their own phone from their dashboard. You control the pace; every screen stays in sync.
          </p>
          <p className="mt-3 text-sm text-faint">Shortcuts: → or Space for next · P pause · R repeat · S skip</p>
          <ButtonLink href={`/ceremony/${slug}/live`} variant="energy" size="lg" className="mt-6">
            {isLive ? "Return to the stage" : ceremony.live_ended_at ? "View the stage" : "Open the stage"}
          </ButtonLink>
          {ceremony.live_ended_at ? <p className="mt-3 text-sm text-success">The live ceremony has ended.</p> : null}
        </section>
      ) : null}

      <section className="panel relative overflow-hidden p-8">
        <div aria-hidden className="absolute -right-10 -top-10 size-48 rounded-full bg-gold/15 blur-3xl" />
        <MonitorPlay className="size-7 text-gold" aria-hidden />
        <h2 className="mt-4 font-display text-3xl">{published ? "Results are published" : "Publish the results"}</h2>
        <p className="mt-2 text-muted">
          Publishing opens the self-paced awards and the Hall of Fame to everyone in the ceremony{ceremony.results_visibility === "public" ? ", and to anyone with the ceremony link" : ", and to anyone you share the private results link with"}.
          {live && !ceremony.live_ended_at ? " If you're hosting live, publish after the show so nothing is spoiled." : ""}
        </p>
        <div className="mt-6">
          {published ? (
            <ActionButton variant="ghost" action={setResultsPublishedAction.bind(null, ceremony.id, false)}
              confirm={{ title: "Hide the results?", body: "Participants will no longer be able to browse the awards or Hall of Fame until you publish again.", confirmLabel: "Hide results" }}>
              Unpublish
            </ActionButton>
          ) : (
            <ActionButton variant="gold" disabled={isLive} action={setResultsPublishedAction.bind(null, ceremony.id, true)}
              confirm={{ title: "Publish the results?", body: "Every winner, nominee and explanation becomes visible.", confirmLabel: "Publish" }}>
              Publish results
            </ActionButton>
          )}
          {isLive ? <p className="mt-2 text-xs text-faint">End the live ceremony first.</p> : null}
        </div>
        {published ? (
          <div className="mt-6 space-y-3">
            <p className="flex items-center gap-2 text-sm text-muted"><Globe className="size-4" aria-hidden />{ceremony.results_visibility === "public" ? "Public results link" : "Private results link"}</p>
            <CopyField value={resultsUrl} label="results-link" shareTitle={`${ceremony.name} — results`} />
            <ButtonLink href={`/ceremony/${slug}/results`} variant="outline" size="sm">Open the Hall of Fame</ButtonLink>
          </div>
        ) : null}
      </section>
    </div>
  );
}
