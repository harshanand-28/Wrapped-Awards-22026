import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { JoinCodeForm } from "@/components/join/join-code-form";

export const metadata: Metadata = { title: "Join a ceremony" };

export default function JoinPage() {
  return (
    <AuthShell eyebrow="You're invited" title="Join a ceremony" subtitle="Paste the invitation link your host shared with you.">
      <JoinCodeForm />
    </AuthShell>
  );
}
