import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Users } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { JoinForm } from "@/components/join/join-form";
import { Notice } from "@/components/shared/notice";
import { getSessionUser } from "@/lib/auth/session";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { resolveInvite } from "@/lib/ceremony/invites";

export const metadata: Metadata = { title: "You're invited", robots: { index: false } };

const MESSAGES = {
  invalid: "This invitation link isn't valid. Check you copied the whole link.",
  revoked: "This invitation link has been replaced. Ask your host for the new one.",
  expired: "This invitation link has expired. Ask your host for a new one.",
  used: "This personal link has already been used. Ask your host for a new one.",
} as const;

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const resolved = await resolveInvite(token);

  if (!resolved.ok) {
    return (
      <AuthShell eyebrow="Invitation" title="Link unavailable" footer={<Link href="/" className="text-gold-light hover:underline">Back to home</Link>}>
        <Notice tone="warning">{MESSAGES[resolved.reason]}</Notice>
      </AuthShell>
    );
  }

  const { ceremony, invite, participantCount, hostName } = resolved;
  const user = await getSessionUser();
  if (user && invite.kind === "group") {
    if (ceremony.host_id === user.id) {
      const { data: hostP } = await getAdminSupabase().from("participants").select("id").eq("ceremony_id", ceremony.id).eq("user_id", user.id).maybeSingle();
      if (hostP) redirect(`/ceremony/${ceremony.slug}/host`);
    } else {
      const { data: p } = await getAdminSupabase().from("participants").select("id").eq("ceremony_id", ceremony.id).eq("user_id", user.id).maybeSingle();
      if (p) redirect(`/ceremony/${ceremony.slug}/participant`);
    }
  }
  const full = participantCount >= ceremony.capacity;
  const closed = Boolean(ceremony.submissions_locked_at);
  const personal = invite.kind === "personal";
  const { data: profile } = user ? await getAdminSupabase().from("profiles").select("display_name").eq("id", user.id).maybeSingle() : { data: null };

  return (
    <AuthShell
      eyebrow={hostName ? `${hostName} invites you to` : "You're invited to"}
      title={ceremony.name}
      subtitle={ceremony.description ?? "Your music defines your year. Your friends decide your fate."}
    >
      <dl className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
        <div className="flex items-center gap-2"><Users className="size-4 text-gold" aria-hidden /><dt className="sr-only">Participants</dt><dd>{participantCount} / {ceremony.capacity} joined</dd></div>
        {ceremony.scheduled_at ? (
          <div className="flex items-center gap-2"><CalendarDays className="size-4 text-gold" aria-hidden /><dt className="sr-only">Ceremony date</dt>
            <dd><time dateTime={ceremony.scheduled_at}>{new Date(ceremony.scheduled_at).toUTCString().slice(0, 22)} UTC</time></dd></div>
        ) : null}
      </dl>
      {!personal && full ? (
        <Notice tone="warning">This ceremony is full ({ceremony.capacity} participants).</Notice>
      ) : !personal && closed ? (
        <Notice tone="warning">Submissions have closed, so this ceremony isn&apos;t accepting new participants.</Notice>
      ) : (
        <JoinForm token={token} personal={personal} defaultName={profile?.display_name ?? undefined} />
      )}
    </AuthShell>
  );
}
