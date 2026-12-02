import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { ButtonLink } from "@/components/shared/button";
import { Notice } from "@/components/shared/notice";
import { LiveCeremony } from "@/components/ceremony/live-ceremony";
import { getCeremonyAccess } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";
import { getLiveView } from "@/lib/ceremony/live-server";

export const metadata: Metadata = { title: "Live ceremony", robots: { index: false } };

export default async function LivePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/ceremony/${slug}/live`);
  const { ceremony, role } = await getCeremonyAccess({ slug }, user);
  if (!ceremony || !role) notFound();
  const isHost = role === "host";
  const exitHref = `/ceremony/${slug}/${isHost ? "host/ceremony" : "participant"}`;

  if (ceremony.mode === "self_paced") {
    return (
      <AppShell>
        <Notice tone="info" title="This ceremony is self-paced">There&apos;s no live show — the results will be published for everyone to explore.</Notice>
        <ButtonLink href={exitHref} variant="outline" className="mt-6">Back</ButtonLink>
      </AppShell>
    );
  }
  if (isHost && !ceremony.awards_locked_at) {
    return (
      <AppShell>
        <Notice tone="warning" title="Lock the awards first">Review and lock the awards before opening the stage.</Notice>
        <ButtonLink href={`/ceremony/${slug}/host/awards`} className="mt-6">Review awards</ButtonLink>
      </AppShell>
    );
  }
  const view = await getLiveView(ceremony);
  return <LiveCeremony ceremonyId={ceremony.id} slug={slug} isHost={isHost} exitHref={exitHref} initial={{ payload: view.payload, version: view.version }} />;
}
