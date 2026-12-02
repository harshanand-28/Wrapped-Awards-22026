"use client";

import { useState, useTransition } from "react";
import { Vote } from "lucide-react";
import { Button } from "@/components/shared/button";
import { Notice } from "@/components/shared/notice";
import { castVoteAction } from "@/lib/awards/actions";

type Ballot = { key: string; name: string; description: string; current: string | null };

export function VotePanel({ ceremonyId, ballots, candidates }: { ceremonyId: string; ballots: Ballot[]; candidates: Array<{ id: string; name: string }> }) {
  return (
    <section aria-labelledby="vote-heading" className="panel border-pink/40 p-6">
      <h2 id="vote-heading" className="flex items-center gap-2 font-display text-2xl"><Vote className="size-5 text-pink" aria-hidden />Cast your votes</h2>
      <p className="mt-1 text-sm text-muted">The host opened these awards to a group vote. Ballots are secret and you can change your vote until the awards are locked.</p>
      <div className="mt-5 space-y-5">
        {ballots.map((b) => <BallotRow key={b.key} ceremonyId={ceremonyId} ballot={b} candidates={candidates} />)}
      </div>
    </section>
  );
}

function BallotRow({ ceremonyId, ballot, candidates }: { ceremonyId: string; ballot: Ballot; candidates: Array<{ id: string; name: string }> }) {
  const [choice, setChoice] = useState(ballot.current ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  const id = `vote-${ballot.key}`;
  return (
    <div>
      <label htmlFor={id} className="font-medium">{ballot.name}</label>
      <p className="text-xs text-faint">{ballot.description}</p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <select id={id} value={choice} onChange={(e) => setChoice(e.target.value)} className="h-11 flex-1 rounded-xl border border-white/10 bg-ink px-3 text-snow">
          <option value="">Choose someone…</option>
          {candidates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <Button type="button" variant="outline" loading={pending} disabled={!choice || choice === ballot.current}
          onClick={() => start(async () => {
            const r = await castVoteAction(ceremonyId, ballot.key, choice);
            setMsg(r.ok ? { ok: true, text: r.message ?? "Saved." } : { ok: false, text: r.error });
          })}>
          {ballot.current ? "Change vote" : "Vote"}
        </Button>
      </div>
      {msg ? <Notice tone={msg.ok ? "success" : "error"} className="mt-2">{msg.text}</Notice> : null}
    </div>
  );
}
