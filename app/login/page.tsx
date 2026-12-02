import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { Notice } from "@/components/shared/notice";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Take your seat"
      subtitle="Sign in to host ceremonies and keep your awards."
      footer={<>New here? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-gold-light hover:underline">Create an account</Link></>}
    >
      {error === "link" ? <Notice tone="warning" className="mb-5">That link has expired or was already used. Please try again.</Notice> : null}
      <LoginForm next={next} />
    </AuthShell>
  );
}
