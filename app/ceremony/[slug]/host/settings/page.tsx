import type { Metadata } from "next";
import { DeleteCeremonyForm, SettingsForm } from "@/components/host/settings-form";
import { loadHostPage } from "@/lib/ceremony/page-guards";

export const metadata: Metadata = { title: "Ceremony settings", robots: { index: false } };

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ceremony } = await loadHostPage(slug, "host/settings");
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <SettingsForm ceremony={ceremony} />
      <DeleteCeremonyForm ceremony={ceremony} />
    </div>
  );
}
