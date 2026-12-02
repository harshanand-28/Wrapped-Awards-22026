"use client";

import { useState } from "react";
import { KeyRound, UserMinus } from "lucide-react";
import { ActionButton } from "@/components/shared/action-button";
import { CopyField } from "@/components/shared/copy-field";
import { createReentryLinkAction, removeParticipantAction } from "@/lib/ceremony/host-actions";

export function ParticipantActions({ ceremonyId, participantId, name, isSelf, canRemove }: { ceremonyId: string; participantId: string; name: string; isSelf: boolean; canRemove: boolean }) {
  const [url, setUrl] = useState<string>();
  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <div className="flex flex-wrap justify-end gap-2">
        {!isSelf ? (
          <ActionButton
            size="sm"
            variant="ghost"
            icon={<KeyRound className="size-4" />}
            action={() => createReentryLinkAction(ceremonyId, participantId)}
            onSuccess={(d) => setUrl((d as { url: string }).url)}
            showSuccess={false}
          >
            Re-send link
          </ActionButton>
        ) : null}
        {canRemove ? (
          <ActionButton
            size="sm"
            variant="danger"
            icon={<UserMinus className="size-4" />}
            action={() => removeParticipantAction(ceremonyId, participantId)}
            confirm={{ title: `Remove ${name}?`, body: "Their submission and any nominations will be permanently deleted. Generated (unlocked) awards will need regenerating.", confirmLabel: "Remove" }}
          >
            Remove
          </ActionButton>
        ) : null}
      </div>
      {url ? (
        <div className="w-full max-w-md rounded-xl border border-gold/20 bg-ink/50 p-3 text-left">
          <p className="mb-2 text-xs text-muted">Send this personal link to {name}. It works once, for 7 days, and reconnects them on any device.</p>
          <CopyField value={url} label={`reentry-${participantId}`} shareTitle="Your ceremony link" />
        </div>
      ) : null}
    </div>
  );
}
