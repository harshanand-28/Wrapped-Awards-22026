"use client";

import { LogOut } from "lucide-react";
import { ActionButton } from "@/components/shared/action-button";
import { leaveCeremonyAction } from "@/lib/ceremony/join-actions";

export function LeaveCeremonyButton({ ceremonyId }: { ceremonyId: string }) {
  return (
    <ActionButton
      variant="ghost"
      size="sm"
      icon={<LogOut className="size-4" />}
      action={() => leaveCeremonyAction(ceremonyId)}
      confirm={{ title: "Leave this ceremony?", body: "Your participation and submission will be permanently deleted. You can rejoin with the invitation link while submissions are open.", confirmLabel: "Leave and delete my data" }}
    >
      Leave ceremony
    </ActionButton>
  );
}
