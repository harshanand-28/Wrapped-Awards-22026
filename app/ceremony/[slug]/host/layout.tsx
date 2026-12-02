import type { ReactNode } from "react";
import { AppShell } from "@/components/shared/app-shell";
import { HostNav } from "@/components/host/host-nav";
import { StageBadge } from "@/components/dashboard/stage-badge";
import { loadHostPage } from "@/lib/ceremony/page-guards";

const HOST_NAV = [
  { href: "host", label: "Overview" },
  { href: "host/awards", label: "Awards" },
  { href: "host/ceremony", label: "Ceremony" },
  { href: "host/settings", label: "Settings" },
];

export default async function HostLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ceremony } = await loadHostPage(slug);
  return (
    <AppShell wide>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">Host · Edition {ceremony.edition}</p>
          <h1 className="mt-2 truncate font-display text-4xl sm:text-5xl">{ceremony.name}</h1>
        </div>
        <StageBadge ceremony={ceremony} />
      </div>
      <HostNav slug={slug} items={HOST_NAV} />
      {children}
    </AppShell>
  );
}
