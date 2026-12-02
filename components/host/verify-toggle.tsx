"use client";

import { BadgeCheck } from "lucide-react";
import { ActionButton } from "@/components/shared/action-button";
import { setSubmissionVerifiedAction } from "@/lib/ceremony/host-actions";

export function VerifyToggle({ ceremonyId, submissionId, verified, disabled }: { ceremonyId: string; submissionId: string; verified: boolean; disabled?: boolean }) {
  return verified ? (
    <ActionButton variant="ghost" size="sm" disabled={disabled} action={() => setSubmissionVerifiedAction(ceremonyId, submissionId, false)}>Remove verification</ActionButton>
  ) : (
    <ActionButton
      variant="gold"
      size="sm"
      disabled={disabled}
      icon={<BadgeCheck className="size-4" />}
      action={() => setSubmissionVerifiedAction(ceremonyId, submissionId, true)}
      confirm={{ title: "Mark as verified?", body: "Only verify if you've seen this participant's actual Wrapped (e.g. they showed you). Verified data is used even when participant-reported data is switched off.", confirmLabel: "Verify" }}
    >
      Mark as verified
    </ActionButton>
  );
}
