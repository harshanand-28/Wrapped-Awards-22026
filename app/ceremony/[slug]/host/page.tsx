import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Circle, ClipboardList, Lock, Trophy, Users } from "lucide-react";
import { Badge } from "@/components/shared/badge";
import { Notice } from "@/components/shared/notice";
import { ActionButton } from "@/components/shared/action-button";
import { ButtonLink } from "@/components/shared/button";
import { InvitePanel } from "@/components/host/invite-panel";
import { ParticipantActions } from "@/components/host/participant-actions";
import { loadHostPage } from "@/lib/ceremony/page-guards";
import { getHostOverview } from "@/lib/ceremony/queries";
import { getActiveGroupInvite, inviteUrl } from "@/lib/ceremony/invites";
import { setSubmissionsLockedAction } from "@/lib/ceremony/host-actions";
import { MODE_LABELS } from "@/lib/ceremony/status";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Host dashboard", robots: { index: false } };

const METHOD_LABELS = { link: "Wrapped link", screenshot: "Screenshots", manual: "Manual entry" } as const;

export default async function HostDashboard({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ created?: string }> }) {
  const { slug } = await params;
  const { created } = await searchParams;
  const { user, ceremony } = await loadHostPage(slug);
  const [overview, token] = await Promise.all([getHostOverview(ceremony.id), getActiveGroupInvite(ceremony.id)]);
  const { participants, submitted, warnings, awards } = overview;
  const total = participants.length;
  const pct = total ? Math.round((submitted / total) * 100) : 0;
  const locked = Boolean(ceremony.submissions_locked_at);
  const awaiting = participants.filter((p) => p.submission?.status !== "submitted");
  const enabledAwards = awards.filter((a) => a.enabled);

  const steps = [
    { label: "Invite friends", done: total >= ceremony.min_participants, detail: `${total} of ${ceremony.capacity} joined` },
    { label: "Collect submissions", done: submitted >= ceremony.min_participants, detail: `${submitted} submitted (min. ${ceremony.min_participants})` },
    { label: "Lock submissions", done: locked, detail: locked ? "Locked" : "Freezes data for the awards" },
    { label: "Generate & review awards", done: Boolean(ceremony.awards_locked_at), detail: ceremony.awards_generated_at ? "Generated" : "After locking" },
    { label: ceremony.mode === "self_paced" ? "Publish results" : "Run the ceremony", done: Boolean(ceremony.results_published_at || ceremony.live_ended_at), detail: MODE_LABELS[ceremony.mode as keyof typeof MODE_LABELS] },
  ];

  return (
    <div className="space-y-8">
      {created ? (
        <Notice tone="success" title="Your ceremony is ready">Share the invitation link below. You&apos;ll see submissions arrive here in real time as you refresh.</Notice>
      ) : null}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Participants", value: `${total}/${ceremony.capacity}`, Icon: Users },
          { label: "Submissions", value: `${pct}%`, Icon: ClipboardList, sub: `${submitted} of ${total}` },
          { label: "Data warnings", value: String(warnings), Icon: AlertTriangle },
          { label: "Awards", value: String(enabledAwards.length), Icon: Trophy, sub: ceremony.awards_locked_at ? "Locked" : ceremony.awards_generated_at ? "Generated" : "Not generated" },
        ].map(({ label, value, Icon, sub }) => (
          <div key={label} className="panel p-5">
            <dt className="flex items-center gap-2 text-sm text-muted"><Icon className="size-4 text-gold" aria-hidden />{label}</dt>
            <dd className="stat-number mt-2 text-4xl">{value}</dd>
            {sub ? <dd className="text-xs text-faint">{sub}</dd> : null}
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <InvitePanel ceremonyId={ceremony.id} ceremonyName={ceremony.name} initialUrl={token ? inviteUrl(token) : null} closed={locked} />

          <section aria-labelledby="people-heading" className="panel p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 id="people-heading" className="font-display text-2xl">Participants</h2>
              {awaiting.length ? <Badge tone="ember">{awaiting.length} awaiting submission</Badge> : total ? <Badge tone="success">Everyone submitted</Badge> : null}
            </div>
            {total === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-white/15 p-6 text-center text-muted">Nobody has joined yet. Share the invitation link to get started.</p>
            ) : (
              <ul className="mt-4 divide-y divide-white/5">
                {participants.map((p) => {
                  const s = p.submission;
                  return (
                    <li key={p.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-medium">
                          {p.display_name} {p.user_id === user.id ? <span className="text-sm text-faint">(you)</span> : null}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {s?.status === "submitted" ? (
                            <Badge tone="success">Submitted · {METHOD_LABELS[s.method as keyof typeof METHOD_LABELS]}</Badge>
                          ) : s ? (
                            <Badge tone="ember">Draft in progress</Badge>
                          ) : (
                            <Badge>Not started</Badge>
                          )}
                          {s?.host_verified_at ? <Badge tone="gold">Verified by you</Badge> : null}
                          {s && s.validation_warnings.length ? <Badge tone="danger">{s.validation_warnings.length} warning{s.validation_warnings.length > 1 ? "s" : ""}</Badge> : null}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-start gap-2 sm:justify-end">
                        <Link href={`/ceremony/${slug}/host/participants/${p.id}`} className="inline-flex h-9 items-center rounded-full border border-gold/50 px-4 text-sm font-semibold text-gold-light hover:bg-gold/10">
                          Review
                        </Link>
                        <ParticipantActions ceremonyId={ceremony.id} participantId={p.id} name={p.display_name} isSelf={p.user_id === user.id} canRemove={!ceremony.awards_locked_at} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-2">
          <section aria-labelledby="steps-heading" className="panel p-6">
            <h2 id="steps-heading" className="font-display text-2xl">Road to the ceremony</h2>
            <ol className="mt-5 space-y-4">
              {steps.map((s, i) => (
                <li key={s.label} className="flex gap-3">
                  {s.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> : <Circle className="mt-0.5 size-5 shrink-0 text-faint" aria-hidden />}
                  <div>
                    <p className={cn("font-medium", s.done && "text-muted")}><span className="sr-only">Step {i + 1}{s.done ? " (done)" : ""}: </span>{s.label}</p>
                    <p className="text-sm text-faint">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 border-t border-white/10 pt-5">
              {locked ? (
                <ActionButton
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(ceremony.awards_locked_at)}
                  action={setSubmissionsLockedAction.bind(null, ceremony.id, false)}
                  confirm={{ title: "Reopen submissions?", body: "Participants will be able to edit again. Any generated awards will be cleared.", confirmLabel: "Reopen" }}
                >
                  Reopen submissions
                </ActionButton>
              ) : (
                <ActionButton
                  variant="gold"
                  icon={<Lock className="size-4" />}
                  disabled={submitted < ceremony.min_participants}
                  action={setSubmissionsLockedAction.bind(null, ceremony.id, true)}
                  confirm={{
                    title: "Lock submissions?",
                    body: `${submitted} of ${total} participants have submitted. Locking freezes everyone's data so awards can be calculated. ${awaiting.length ? `${awaiting.length} participant(s) haven't submitted and won't be eligible for data-based awards.` : ""}`,
                    confirmLabel: "Lock submissions",
                  }}
                >
                  Lock submissions
                </ActionButton>
              )}
              {locked ? (
                <ButtonLink href={`/ceremony/${slug}/host/${ceremony.awards_locked_at ? "ceremony" : "awards"}`} className="mt-3 w-full">
                  {ceremony.awards_locked_at ? "Go to the ceremony" : ceremony.awards_generated_at ? "Review awards" : "Calculate awards"}
                </ButtonLink>
              ) : null}
              {!locked && submitted < ceremony.min_participants ? (
                <p className="mt-2 text-xs text-faint">Needs at least {ceremony.min_participants} completed submissions.</p>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
