import type { Metadata } from "next";
import { AppShell, PageHeading } from "@/components/shared/app-shell";
import { CreateCeremonyForm } from "@/components/dashboard/create-ceremony-form";
import { requireAccountPage } from "@/lib/auth/guards";
import { getAdminSupabase } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Create a ceremony" };

export default async function CreatePage() {
  const user = await requireAccountPage("/create");
  const { data: profile } = await getAdminSupabase().from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return (
    <AppShell>
      <PageHeading eyebrow="New ceremony" title="Set the stage">
        Name your ceremony, pick a format, and you&apos;ll get an invitation link to share with up to 20 friends.
      </PageHeading>
      <CreateCeremonyForm defaultHostName={profile?.display_name ?? ""} />
    </AppShell>
  );
}
