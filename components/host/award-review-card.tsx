"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Crown, Gavel, RotateCcw, Vote } from "lucide-react";
import { Badge } from "@/components/shared/badge";
import { Button } from "@/components/shared/button";
import { ActionButton } from "@/components/shared/action-button";
import { Field, Textarea } from "@/components/shared/field";
import { Notice } from "@/components/shared/notice";
import { clearOverrideAction, overrideAwardAction, setAwardApprovedAction, setAwardEnabledAction, setAwardModeAction, setHostSelectionAction } from "@/lib/awards/actions";
import { cn } from "@/lib/utils/cn";

export type ReviewEntry = { key: string; names: string; scoreLabel: string; rank: number };
export type ReviewAward = {
  key: string;
  name: string;
  description: string;
  group: string;
  calculation: string;
  enabled: boolean;
  mode: "computed" | "host_selected" | "participant_vote";
  allowedModes: Array<"computed" | "host_selected" | "participant_vote">;
  status: "pending" | "unavailable" | "nominated" | "approved";
  reason: string | null;
  nominees: ReviewEntry[];
  winners: Array<{ names: string; commentary: string; isOverride: boolean; overrideReason: string | null }>;
  explanation: string | null;
  candidates: ReviewEntry[];
  hostSelection: { nomineeIds: string[]; winnerIds: string[] } | null;
  votesCast: number;
};

const STATUS: Record<ReviewAward["status"], { label: string; tone: "success" | "gold" | "ember" | "neutral" }> = {
  approved: { label: "Approved", tone: "success" },
  nominated: { label: "Ready to review", tone: "gold" },
  pending: { label: "Needs your decision", tone: "ember" },
  unavailable: { label: "Unavailable", tone: "neutral" },
};

const MODE_LABEL = { computed: "Calculated", host_selected: "Host's choice", participant_vote: "Group vote" } as const;

export function AwardReviewCard({ ceremonyId, award, participants, locked }: { ceremonyId: string; award: ReviewAward; participants: Array<{ id: string; name: string }>; locked: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const overrideDialog = useRef<HTMLDialogElement>(null);
  const [overrideKeys, setOverrideKeys] = useState<string[]>([]);
  const [overrideReason, setOverrideReason] = useState("");
  const [selWinners, setSelWinners] = useState<string[]>(award.hostSelection?.winnerIds ?? []);
  const [selNominees, setSelNominees] = useState<string[]>(award.hostSelection?.nomineeIds ?? []);
  const status = STATUS[award.status];
  const disabled = locked || pending;

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(undefined);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error);
      else {
        after?.();
        router.refresh();
      }
    });
  }

  return (
    <article className={cn("panel p-6", !award.enabled && "opacity-60")} aria-labelledby={`award-${award.key}`}>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">{award.group}</p>
          <h3 id={`award-${award.key}`} className="mt-1 font-display text-2xl">{award.name}</h3>
          <p className="mt-1 text-sm text-muted">{award.description}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Badge tone={status.tone}>{award.enabled ? status.label : "Removed"}</Badge>
          <Badge>{MODE_LABEL[award.mode]}</Badge>
        </div>
      </header>

      {award.enabled ? (
        <>
          {award.reason ? <Notice tone={award.status === "pending" ? "warning" : "info"} className="mt-4">{award.reason}</Notice> : null}

          {award.mode === "host_selected" ? (
            <fieldset className="mt-5 rounded-xl border border-white/10 p-4" disabled={disabled}>
              <legend className="px-1 text-sm font-medium">Your choice</legend>
              <p className="mb-3 text-xs text-faint">Pick the winner (up to 3 for a joint award) and optionally other nominees to introduce on stage.</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {participants.map((p) => {
                  const win = selWinners.includes(p.id);
                  const nom = selNominees.includes(p.id);
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-ink/40 px-3 py-2">
                      <span className="truncate text-sm">{p.name}</span>
                      <span className="flex gap-1">
                        <button type="button" aria-pressed={win} onClick={() => setSelWinners((w) => (win ? w.filter((x) => x !== p.id) : [...w, p.id].slice(-3)))}
                          className={cn("rounded-full border px-2.5 py-1 text-xs", win ? "border-gold bg-gold/20 text-gold-light" : "border-white/10 text-muted")}>
                          <Crown className="mr-1 inline size-3" aria-hidden />Winner
                        </button>
                        <button type="button" aria-pressed={nom} disabled={win} onClick={() => setSelNominees((n) => (nom ? n.filter((x) => x !== p.id) : [...n, p.id]))}
                          className={cn("rounded-full border px-2.5 py-1 text-xs disabled:opacity-30", nom ? "border-pink bg-pink/15 text-pink" : "border-white/10 text-muted")}>
                          Nominee
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <Button type="button" size="sm" className="mt-3" loading={pending} disabled={!selWinners.length}
                onClick={() => run(() => setHostSelectionAction(ceremonyId, award.key, { winnerIds: selWinners, nomineeIds: selNominees.filter((n) => !selWinners.includes(n)) }))}>
                Save choice
              </Button>
            </fieldset>
          ) : null}

          {award.mode === "participant_vote" ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted"><Vote className="size-4 text-pink" aria-hidden />{award.votesCast} vote{award.votesCast === 1 ? "" : "s"} cast so far. Ballots are secret — you only see the result.</p>
          ) : null}

          {award.nominees.length ? (
            <div className="mt-5">
              <h4 className="text-sm font-medium text-muted">Nominees</h4>
              <ol className="mt-2 space-y-1.5">
                {award.nominees.map((n) => (
                  <li key={n.key} className="flex items-baseline justify-between gap-4 text-sm">
                    <span><span className="stat-number mr-2 text-gold">{n.rank}</span>{n.names}</span>
                    <span className="text-right text-faint">{n.scoreLabel}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {award.winners.length ? (
            <div className="mt-5 rounded-xl border border-gold/30 bg-gold/5 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-gold-light"><Crown className="size-4" aria-hidden />{award.winners.length > 1 ? "Joint winners" : "Winner"}: {award.winners.map((w) => w.names).join(", ")}</p>
              {award.winners.map((w) => <p key={w.names} className="mt-2 text-sm italic text-muted">&ldquo;{w.commentary}&rdquo;</p>)}
              {award.winners[0].isOverride ? <p className="mt-2 text-xs text-ember">Host override — reason: {award.winners[0].overrideReason}</p> : null}
              {award.explanation ? <p className="mt-3 text-xs text-faint">{award.explanation}</p> : null}
            </div>
          ) : null}

          {error ? <Notice tone="error" className="mt-4">{error}</Notice> : null}

          <footer className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            {award.status === "nominated" ? (
              <Button size="sm" icon={<CheckCircle2 className="size-4" />} loading={pending} disabled={disabled} onClick={() => run(() => setAwardApprovedAction(ceremonyId, award.key, true))}>Approve</Button>
            ) : null}
            {award.status === "approved" ? (
              <Button size="sm" variant="ghost" loading={pending} disabled={disabled} onClick={() => run(() => setAwardApprovedAction(ceremonyId, award.key, false))}>Unapprove</Button>
            ) : null}
            {award.mode !== "host_selected" && award.candidates.length ? (
              award.winners[0]?.isOverride ? (
                <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} disabled={disabled} onClick={() => run(() => clearOverrideAction(ceremonyId, award.key))}>Restore calculated result</Button>
              ) : (
                <Button size="sm" variant="outline" icon={<Gavel className="size-4" />} disabled={disabled} onClick={() => overrideDialog.current?.showModal()}>
                  {award.status === "pending" ? "Resolve tie" : "Override"}
                </Button>
              )
            ) : null}
            {award.allowedModes.length > 1 ? (
              <label className="ml-auto flex items-center gap-2 text-xs text-muted">
                Decided by
                <select className="h-9 rounded-lg border border-white/10 bg-ink px-2 text-sm text-snow" value={award.mode} disabled={disabled}
                  onChange={(e) => run(() => setAwardModeAction(ceremonyId, award.key, e.target.value as ReviewAward["mode"]))}>
                  {award.allowedModes.map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
                </select>
              </label>
            ) : null}
            <ActionButton size="sm" variant="ghost" disabled={disabled} className={award.allowedModes.length > 1 ? "" : "ml-auto"} action={() => setAwardEnabledAction(ceremonyId, award.key, false)} showSuccess={false}>
              Remove from ceremony
            </ActionButton>
          </footer>

          <dialog ref={overrideDialog} aria-labelledby={`ovr-${award.key}`} className="m-auto w-[min(92vw,32rem)] rounded-2xl border border-gold/20 bg-plum p-6 text-snow backdrop:bg-black/70">
            <h2 id={`ovr-${award.key}`} className="font-display text-2xl">{award.status === "pending" ? "Resolve the tie" : "Override the result"}</h2>
            <p className="mt-2 text-sm text-muted">Choose from the eligible participants. Your reason is recorded in the audit log and shown with the award.</p>
            <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {award.candidates.map((c) => (
                <li key={c.key}>
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-ink/50 px-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" className="size-4 accent-[var(--color-gold)]" checked={overrideKeys.includes(c.key)}
                        onChange={(e) => setOverrideKeys((k) => (e.target.checked ? [...k, c.key].slice(-3) : k.filter((x) => x !== c.key)))} />
                      {c.names}
                    </span>
                    <span className="text-faint">{c.scoreLabel}</span>
                  </label>
                </li>
              ))}
            </ul>
            <Field label="Reason" htmlFor={`ovr-reason-${award.key}`} className="mt-4">
              <Textarea id={`ovr-reason-${award.key}`} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} maxLength={280} placeholder="e.g. Tie broken by group cheer at the party" />
            </Field>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => overrideDialog.current?.close()}>Cancel</Button>
              <Button type="button" loading={pending} disabled={!overrideKeys.length || overrideReason.trim().length < 3}
                onClick={() => run(() => overrideAwardAction(ceremonyId, award.key, { winnerKeys: overrideKeys, reason: overrideReason }), () => overrideDialog.current?.close())}>
                Save decision
              </Button>
            </div>
          </dialog>
        </>
      ) : (
        <div className="mt-4">
          <ActionButton size="sm" variant="outline" disabled={disabled} action={() => setAwardEnabledAction(ceremonyId, award.key, true)} showSuccess={false}>Add back to ceremony</ActionButton>
        </div>
      )}
    </article>
  );
}
