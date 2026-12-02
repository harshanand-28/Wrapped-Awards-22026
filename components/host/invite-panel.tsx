"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { ActionButton } from "@/components/shared/action-button";
import { CopyField } from "@/components/shared/copy-field";
import { regenerateInviteAction } from "@/lib/ceremony/host-actions";

export function InvitePanel({ ceremonyId, ceremonyName, initialUrl, closed }: { ceremonyId: string; ceremonyName: string; initialUrl: string | null; closed: boolean }) {
  const [url, setUrl] = useState(initialUrl);
  return (
    <section aria-labelledby="invite-heading" className="panel p-6">
      <h2 id="invite-heading" className="font-display text-2xl">Invitation link</h2>
      <p className="mt-1 text-sm text-muted">
        {closed ? "Submissions are locked, so new people can't join right now." : "Share this in your group chat. Anyone with the link can join until the ceremony is full."}
      </p>
      <div className="mt-4">
        {url ? <CopyField value={url} label="invite" shareTitle={ceremonyName} shareText={`You're invited to ${ceremonyName} — submit your Wrapped and let the awards begin.`} /> : <p className="text-sm text-muted">No active link.</p>}
      </div>
      <ActionButton
        className="mt-3"
        size="sm"
        variant="ghost"
        icon={<RefreshCw className="size-4" />}
        action={() => regenerateInviteAction(ceremonyId)}
        onSuccess={(d) => setUrl((d as { url: string }).url)}
        confirm={{ title: "Replace the invitation link?", body: "The current link will stop working immediately. People who already joined are not affected.", confirmLabel: "Replace link" }}
      >
        Replace link
      </ActionButton>
    </section>
  );
}
