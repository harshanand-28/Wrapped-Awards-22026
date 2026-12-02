import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { ButtonLink } from "@/components/shared/button";
import { Notice } from "@/components/shared/notice";
import { SelfPaced } from "@/components/results/self-paced";
import { buildScript } from "@/lib/awards/server";
import { resolveResultsAccess } from "@/lib/ceremony/results";

export const metadata: Metadata = { title: "The awards", robots: { index: false } };

export default async function SelfPacedPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ k?: string }> }) {
  const { slug } = await params;
  const { k } = await searchParams;
  const access = await resolveResultsAccess({ slug }, k);
  if (!access.ceremony) notFound();
  if (!access.allowed) {
    if (access.role === "participant") {
      return (
        <AppShell>
          <Notice tone="info" title="Not yet!">The awards open here once the host publishes the results.</Notice>
          <ButtonLink href={`/ceremony/${slug}/participant`} variant="outline" className="mt-6">Back</ButtonLink>
        </AppShell>
      );
    }
    if (!access.user && !k) redirect(`/login?next=/ceremony/${slug}/awards`);
    notFound();
  }
  const script = await buildScript(access.ceremony);
  const keyQ = k ? `?k=${encodeURIComponent(k)}` : "";
  return <SelfPaced script={script} exitHref={`/ceremony/${slug}/results${keyQ}`} exitLabel="Hall of Fame" />;
}
