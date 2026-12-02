import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string; upgrade?: string }> }) {
  const { next, upgrade } = await searchParams;
  return (
    <AuthShell
      eyebrow="Join the academy"
      title="Create your account"
      subtitle="Host your own ceremony in minutes. Guests never need an account to join."
      footer={<>Already have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-gold-light hover:underline">Sign in</Link></>}
    >
      <RegisterForm next={next} upgrade={upgrade === "1"} />
    </AuthShell>
  );
}
