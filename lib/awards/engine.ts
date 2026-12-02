import { allPairs, type MusicSets } from "@/lib/compatibility/jaccard";
import { AWARD_DEFINITIONS, type AwardDefinition, type ComputeContext } from "./catalog";
import { pickCommentary } from "./commentary";
import { hasSubmitted, usableArtists, usableTracks } from "./eligibility";
import { MAX_JOINT_WINNERS, rankEntries, selectNominees, topGroup } from "./ranking";
import type { AwardResult, EngineInput, Entry, RankedEntry, SelectionMode } from "./types";

/** Minimum votes before a participant-voted award can be decided. */
export const MIN_VOTES = 3;

export function resolveMode(def: AwardDefinition, requested?: SelectionMode): SelectionMode {
  return requested && def.allowedModes.includes(requested) ? requested : def.defaultMode;
}

export function buildMusicSets(input: EngineInput): MusicSets[] {
  return input.participants.filter(hasSubmitted).map((p) => ({
    id: p.id,
    artists: new Set(usableArtists(p, input).map((a) => a.key)),
    tracks: new Set(usableTracks(p, input).map((t) => t.key)),
  }));
}

function nameOf(input: EngineInput) {
  const names = new Map(input.participants.map((p) => [p.id, p.displayName]));
  return (id: string) => names.get(id) ?? "Unknown";
}

function labelOf(input: EngineInput) {
  const name = nameOf(input);
  return (e: Entry) => e.participantIds.map(name).join(" & ");
}

/** Renders commentary for one entry (also used for host overrides). */
export function renderCommentary(def: AwardDefinition, input: EngineInput, entry: Entry, chooser?: string): string {
  const name = nameOf(input);
  return pickCommentary(
    def.commentary,
    { ...entry.vars, name: name(entry.participantIds[0]), partner: entry.participantIds[1] ? name(entry.participantIds[1]) : undefined, chooser },
    `${input.ceremonyId}:${def.key}:${entry.participantIds.join("+")}`,
  );
}

function commentaryFor(def: AwardDefinition, input: EngineInput, winners: RankedEntry[], chooser?: string): string[] {
  return winners.map((w) => renderCommentary(def, input, w, chooser));
}

function unavailable(def: AwardDefinition, mode: SelectionMode, reason: string, coverage: AwardResult["coverage"]): AwardResult {
  return { key: def.key, mode, status: "unavailable", reason, ranked: [], nominees: [], winners: [], isTie: false, explanation: reason, commentary: [], coverage };
}

function decide(def: AwardDefinition, mode: SelectionMode, input: EngineInput, ranked: RankedEntry[], coverage: AwardResult["coverage"], explanation: string, chooser?: string): AwardResult {
  const winners = topGroup(ranked);
  const nominees = selectNominees(ranked);
  const isTie = winners.length > 1;
  if (winners.length > MAX_JOINT_WINNERS) {
    return {
      key: def.key, mode, status: "awaiting_host",
      reason: `${winners.length}-way tie — the host needs to choose the winner${def.isPair ? "s" : ""}.`,
      ranked, nominees, winners, isTie, explanation, commentary: [], coverage,
    };
  }
  return { key: def.key, mode, status: "available", ranked, nominees, winners, isTie, explanation, commentary: commentaryFor(def, input, winners, chooser), coverage };
}

function computeAward(def: AwardDefinition, input: EngineInput, ctx: ComputeContext): AwardResult {
  const submitted = ctx.submitted.length;
  const { entries, qualifies, noWinnerReason } = def.compute!(ctx);
  const eligibleIds = new Set(entries.flatMap((e) => e.participantIds));
  const coverage = { eligible: eligibleIds.size, submitted };

  if (eligibleIds.size < def.minEligible || (submitted > 0 && eligibleIds.size / submitted < def.minCoverage)) {
    const needed = Math.max(def.minEligible, Math.ceil(def.minCoverage * submitted));
    return unavailable(def, "computed", `Not enough comparable data: ${eligibleIds.size} of ${submitted} participants qualified (needs ${needed}).`, coverage);
  }

  const ranked = rankEntries(entries.filter(qualifies), def.direction, labelOf(input));
  if (!ranked.length) return unavailable(def, "computed", noWinnerReason, coverage);

  const top = topGroup(ranked);
  const explanation = [
    def.calculation,
    `${eligibleIds.size} of ${submitted} participants had comparable data.`,
    top.length > 1 ? `Joint result: ${top.map(labelOf(input)).join(", ")} tied at ${top[0].scoreLabel}.` : `Top result: ${top[0].scoreLabel}.`,
  ].join(" ");
  return decide(def, "computed", input, ranked, coverage, explanation);
}

function hostAward(def: AwardDefinition, input: EngineInput): AwardResult {
  const valid = new Set(input.participants.map((p) => p.id));
  const sel = input.hostSelections?.[def.key];
  const coverage = { eligible: input.participants.length, submitted: input.participants.filter(hasSubmitted).length };
  const winnerIds = [...new Set(sel?.winnerIds ?? [])].filter((id) => valid.has(id)).slice(0, MAX_JOINT_WINNERS);
  if (!winnerIds.length) {
    return { ...unavailable(def, "host_selected", "Waiting for the host to choose.", coverage), status: "awaiting_host" };
  }
  const nomineeIds = [...new Set([...winnerIds, ...(sel?.nomineeIds ?? [])])].filter((id) => valid.has(id)).slice(0, 5);
  const ranked: RankedEntry[] = nomineeIds.map((id) => ({
    participantIds: [id], score: winnerIds.includes(id) ? 1 : 0, rank: winnerIds.includes(id) ? 1 : winnerIds.length + 1,
    scoreLabel: winnerIds.includes(id) ? "Host's choice" : "Nominated by the host", stats: {}, vars: {},
  }));
  const winners = ranked.filter((r) => r.rank === 1);
  return {
    key: def.key, mode: "host_selected", status: "available", ranked, nominees: ranked, winners, isTie: winners.length > 1,
    explanation: "An honorary award chosen by the host. It reflects the host's judgement, not a measurement of anyone's music.",
    commentary: commentaryFor(def, input, winners, "the host"), coverage,
  };
}

function voteAward(def: AwardDefinition, input: EngineInput): AwardResult {
  const valid = new Set(input.participants.map((p) => p.id));
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const v of input.votes?.[def.key] ?? []) {
    if (!valid.has(v.voterId) || !valid.has(v.nomineeId) || v.voterId === v.nomineeId || seen.has(v.voterId)) continue;
    seen.add(v.voterId);
    counts.set(v.nomineeId, (counts.get(v.nomineeId) ?? 0) + 1);
  }
  const coverage = { eligible: seen.size, submitted: input.participants.length };
  if (seen.size < MIN_VOTES) {
    return { ...unavailable(def, "participant_vote", `Voting open: ${seen.size} of at least ${MIN_VOTES} votes cast.`, coverage), status: "awaiting_host" };
  }
  const entries: Entry[] = [...counts.entries()].map(([id, n]) => ({
    participantIds: [id], score: n, scoreLabel: `${n} ${n === 1 ? "vote" : "votes"}`, stats: { votes: n }, vars: { votes: String(n) },
  }));
  const ranked = rankEntries(entries, "desc", labelOf(input));
  return decide(def, "participant_vote", input, ranked, coverage, `Decided by participant vote: ${seen.size} votes cast. It's entertainment, not a measurement.`, "the group vote");
}

/**
 * Runs every enabled award. Pure and deterministic: identical input always
 * yields identical output (no randomness, clock or external calls).
 */
export function runAwardsEngine(input: EngineInput): AwardResult[] {
  const musicSets = buildMusicSets(input);
  const ctx: ComputeContext = { input, submitted: input.participants.filter(hasSubmitted), musicSets, pairs: allPairs(musicSets) };
  const disabled = new Set(input.disabledAwards ?? []);

  return AWARD_DEFINITIONS.filter((d) => !disabled.has(d.key)).map((def) => {
    const mode = resolveMode(def, input.selectionModes?.[def.key]);
    if (mode === "computed") return computeAward(def, input, ctx);
    if (mode === "participant_vote") return voteAward(def, input);
    return hostAward(def, input);
  });
}
