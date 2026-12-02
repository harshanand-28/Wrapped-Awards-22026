import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell, PageHeading } from "@/components/shared/app-shell";
import { Notice } from "@/components/shared/notice";
import { SubmissionEditor } from "@/components/submission/submission-editor";
import { loadParticipantPage } from "@/lib/ceremony/page-guards";
import { loadSubmission } from "@/lib/submissions/load";
import { emptyState, stateFromLoaded } from "@/lib/submissions/editor-state";

export const metadata: Metadata = { title: "Submit your Wrapped", robots: { index: false } };

export default async function SubmitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ceremony, participant } = await loadParticipantPage(slug, "participant/submit");
  const existing = await loadSubmission(participant.id);
  const locked = Boolean(ceremony.submissions_locked_at);

  return (
    <AppShell>
      <Link href={`/ceremony/${slug}/participant`} className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-snow">
        <ArrowLeft className="size-4" aria-hidden />Back to {ceremony.name}
      </Link>
      <PageHeading eyebrow={`${ceremony.name} · Edition ${ceremony.edition}`} title={existing ? "Your submission" : "Submit your Wrapped"}>
        Add what your {ceremony.edition} Wrapped shows. Everything is optional — missing stats simply make you ineligible for that award, never a loser.
      </PageHeading>
      {locked ? (
        <Notice tone="warning" title="Submissions are locked">The host has locked submissions, so changes can&apos;t be made right now.</Notice>
      ) : (
        <SubmissionEditor
          ceremonyId={ceremony.id}
          ceremonySlug={slug}
          edition={ceremony.edition}
          initial={existing ? stateFromLoaded(existing) : emptyState(ceremony.edition)}
          hasExisting={Boolean(existing)}
          alreadySubmitted={existing?.status === "submitted"}
        />
      )}
    </AppShell>
  );
}
