import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Crown, Plus, Ticket } from "lucide-react";
import { AppShell, PageHeading } from "@/components/shared/app-shell";
import { ButtonLink } from "@/components/shared/button";
import { Notice } from "@/components/shared/notice";
import { StageBadge } from "@/components/dashboard/stage-badge";
import { requireUserPage } from "@/lib/auth/guards";
import { logoutAction } from "@/lib/auth/actions";
import { listMyCeremonies } from "@/lib/ceremony/queries";

export const metadata: Metadata = { title: "My ceremonies" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUserPage("/dashboard");
  const sp = await searchParams;
  const { hosted, joined } = await listMyCeremonies(user.id);

  return (
    <AppShell wide>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading eyebrow={user.isAnonymous ? "Guest session" : user.email ?? "Your account"} title="My ceremonies" />
        <div className="mb-8 flex flex-wrap gap-2">
          <ButtonLink href="/create" icon={<Plus className="size-4" />}>New ceremony</ButtonLink>
          <form action={logoutAction}><button className="h-11 rounded-full px-4 text-sm text-muted hover:text-snow">Sign out</button></form>
        </div>
      </div>

      {sp.deleted ? <Notice tone="success" className="mb-6">The ceremony and all of its data were deleted.</Notice> : null}
      {sp.left ? <Notice tone="success" className="mb-6">You left the ceremony and your data was deleted.</Notice> : null}
      {sp.passwordUpdated ? <Notice tone="success" className="mb-6">Your password was updated.</Notice> : null}
      {user.isAnonymous ? (
        <Notice tone="info" title="You're using a guest session" className="mb-8">
          Your access lives in this browser. <Link href="/register?next=/dashboard&upgrade=1" className="text-gold-light underline">Create an account</Link> to keep your awards on any device and host your own ceremony.
        </Notice>
      ) : null}

      <section aria-labelledby="hosted-heading" className="mb-12">
        <h2 id="hosted-heading" className="mb-4 flex items-center gap-2 font-display text-2xl"><Crown className="size-5 text-gold" aria-hidden />Hosting</h2>
        {hosted.length === 0 ? (
          <div className="panel flex flex-col items-start gap-4 p-8">
            <p className="text-muted">You&apos;re not hosting any ceremonies yet.</p>
            <ButtonLink href="/create" variant="outline">Create your first ceremony</ButtonLink>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {hosted.map((c) => (
              <li key={c.id}>
                <Link href={`/ceremony/${c.slug}/host`} className="panel group flex h-full items-center gap-4 p-5 transition-colors hover:border-gold/40">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-xl">{c.name}</p>
                    <p className="mt-1 text-sm text-faint">{c.participantCount} / {c.capacity} participants · Edition {c.edition}</p>
                    <div className="mt-3"><StageBadge ceremony={c} /></div>
                  </div>
                  <ChevronRight className="size-5 text-faint transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="joined-heading">
        <h2 id="joined-heading" className="mb-4 flex items-center gap-2 font-display text-2xl"><Ticket className="size-5 text-pink" aria-hidden />Invited to</h2>
        {joined.length === 0 ? (
          <div className="panel p-8 text-muted">
            When a friend invites you, their ceremony shows up here. <Link href="/join" className="text-gold-light underline">Have a link?</Link>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {joined.map(({ ceremony: c, participantName }) => (
              <li key={c.id}>
                <Link href={`/ceremony/${c.slug}/participant`} className="panel group flex h-full items-center gap-4 p-5 transition-colors hover:border-gold/40">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-xl">{c.name}</p>
                    <p className="mt-1 text-sm text-faint">as {participantName}</p>
                    <div className="mt-3"><StageBadge ceremony={c} /></div>
                  </div>
                  <ChevronRight className="size-5 text-faint transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
