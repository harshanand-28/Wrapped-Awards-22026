import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { requireUserPage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  await requireUserPage("/reset-password");
  return (
    <AuthShell eyebrow="Password reset" title="Choose a new password">
      <ResetPasswordForm />
    </AuthShell>
  );
}
