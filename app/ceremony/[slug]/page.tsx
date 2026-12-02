import { notFound, redirect } from "next/navigation";
import { getCeremonyAccess } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";

/** Routes a visitor to the right view of a ceremony for their role. */
export default async function CeremonyIndex({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getSessionUser();
  const { ceremony, role } = await getCeremonyAccess({ slug }, user);
  if (!ceremony) notFound();
  if (role === "host") redirect(`/ceremony/${slug}/host`);
  if (role === "participant") redirect(`/ceremony/${slug}/participant`);
  if (ceremony.results_published_at) redirect(`/ceremony/${slug}/results`);
  if (!user) redirect(`/login?next=/ceremony/${slug}`);
  notFound();
}
