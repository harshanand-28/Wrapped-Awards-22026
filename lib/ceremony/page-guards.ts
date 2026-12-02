import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCeremonyAccess } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";

/** Page guard: the viewer must host this ceremony. */
export async function loadHostPage(slug: string, path = "host") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/ceremony/${slug}/${path}`);
  const access = await getCeremonyAccess({ slug }, user);
  if (!access.ceremony) notFound();
  if (access.role !== "host") {
    if (access.role === "participant") redirect(`/ceremony/${slug}/participant`);
    notFound(); // don't reveal that the ceremony exists
  }
  return { user, ceremony: access.ceremony, hostParticipant: access.participant };
}

/** Page guard: the viewer must be a participant (the host may also be one). */
export async function loadParticipantPage(slug: string, path = "participant") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/ceremony/${slug}/${path}`);
  const access = await getCeremonyAccess({ slug }, user);
  if (!access.ceremony) notFound();
  if (!access.participant) {
    if (access.role === "host") redirect(`/ceremony/${slug}/host`);
    notFound();
  }
  return { user, ceremony: access.ceremony, participant: access.participant, isHost: access.role === "host" };
}
