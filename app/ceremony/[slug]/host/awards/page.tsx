import type { Metadata } from "next";
import { Calculator, Lock, Unlock } from "lucide-react";
import { ActionButton } from "@/components/shared/action-button";
import { Notice } from "@/components/shared/notice";
import { AwardReviewCard, type ReviewAward, type ReviewEntry } from "@/components/host/award-review-card";
import { AWARDS_BY_KEY, GROUP_LABELS } from "@/lib/awards/catalog";
import { generateAwardsAction, setAwardsLockedAction } from "@/lib/awards/actions";
import { entryKey, previewResults } from "@/lib/awards/server";
import { loadHostPage } from "@/lib/ceremony/page-guards";
import { getAdminSupabase } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Review awards", robots: { index: false } };

export default async function AwardsReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ceremony } = await loadHostPage(slug, "host/awards");

  if (!ceremony.submissions_locked_at) {
    return <Notice tone="info" title="Lock submissions first">Awards are calculated from a frozen snapshot of everyone&apos;s data. Lock submissions on the Overview tab when you&apos;re ready.</Notice>;
  }

  const db = getAdminSupabase();
  const [{ results, names, awards }, { data: noms }, { data: wins }, { data: votes }] = await Promise.all([
    previewResults(ceremony),
    db.from("nominations").select("*").eq("ceremony_id", ceremony.id).order("rank"),
    db.from("winners").select("*").eq("ceremony_id", ceremony.id),
    db.from("votes").select("award_id").eq("ceremony_id", ceremony.id),
  ]);
  const label = (a: string, b: string | null) => [a, b].filter(Boolean).map((id) => names.get(id as string) ?? "Former participant").join(" & ");
  const participants = [...names.entries()].map(([id, name]) => ({ id, name }));
  const locked = Boolean(ceremony.awards_locked_at);
  const generated = Boolean(ceremony.awards_generated_at);

  const review: ReviewAward[] = awards.map((a) => {
    const def = AWARDS_BY_KEY.get(a.award_key)!;
    const result = results.get(a.award_key);
    const w = (wins ?? []).filter((x) => x.award_id === a.id);
    const candidates: ReviewEntry[] = (result?.ranked ?? []).map((e) => ({ key: entryKey(e.participantIds), names: e.participantIds.map((id) => names.get(id) ?? "").join(" & "), scoreLabel: e.scoreLabel, rank: e.rank }));
    return {
      key: a.award_key,
      name: def.name,
      description: def.description,
      group: GROUP_LABELS[def.group],
      calculation: def.calculation,
      enabled: a.enabled,
      mode: a.selection_mode as ReviewAward["mode"],
      allowedModes: def.allowedModes,
      status: a.status as ReviewAward["status"],
      reason: a.unavailable_reason,
      nominees: (noms ?? []).filter((n) => n.award_id === a.id).map((n) => ({ key: n.id, names: label(n.participant_id, n.partner_participant_id), scoreLabel: n.score_label ?? "", rank: n.rank })),
      winners: w.map((x) => ({ names: label(x.participant_id, x.partner_participant_id), commentary: x.commentary, isOverride: x.is_override, overrideReason: x.override_reason })),
      explanation: w[0]?.explanation ?? null,
      candidates,
      hostSelection: (a.host_selection as ReviewAward["hostSelection"]) ?? null,
      votesCast: (votes ?? []).filter((v) => v.award_id === a.id).length,
    };
  });
  const enabled = review.filter((r) => r.enabled);
  const approved = enabled.filter((r) => r.status === "approved").length;
  const unavailable = enabled.filter((r) => r.status === "unavailable").length;
  const open = enabled.length - approved - unavailable;

  return (
    <div className="space-y-6">
      <div className="panel flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl">Awards review</h2>
          <p className="mt-1 text-sm text-muted">
            {generated ? `${approved} approved · ${open} to decide · ${unavailable} unavailable (not enough comparable data)` : "Calculate the awards from the locked submissions to begin."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!locked ? (
            <ActionButton variant={generated ? "ghost" : "gold"} icon={<Calculator className="size-4" />} action={generateAwardsAction.bind(null, ceremony.id)}
              confirm={generated ? { title: "Recalculate all awards?", body: "Results are recalculated from the current data. Approvals are cleared; your honorary choices and overrides are kept.", confirmLabel: "Recalculate" } : undefined}>
              {generated ? "Recalculate" : "Calculate awards"}
            </ActionButton>
          ) : null}
          {generated ? (
            locked ? (
              <ActionButton variant="ghost" icon={<Unlock className="size-4" />} action={setAwardsLockedAction.bind(null, ceremony.id, false)} disabled={Boolean(ceremony.live_started_at)}>Unlock awards</ActionButton>
            ) : (
              <ActionButton icon={<Lock className="size-4" />} action={setAwardsLockedAction.bind(null, ceremony.id, true)} disabled={open > 0}
                confirm={{ title: "Lock the awards?", body: "Locked awards can be presented live or published. You can unlock them until the live ceremony starts.", confirmLabel: "Lock awards" }}>
                Lock awards
              </ActionButton>
            )
          ) : null}
        </div>
      </div>
      {locked ? <Notice tone="success" title="Awards are locked">Head to the Ceremony tab to go live or publish the results.</Notice> : null}
      {generated ? (
        <div className="grid gap-6 xl:grid-cols-2">
          {review.map((award) => <AwardReviewCard key={award.key} ceremonyId={ceremony.id} award={award} participants={participants} locked={locked} />)}
        </div>
      ) : null}
    </div>
  );
}
