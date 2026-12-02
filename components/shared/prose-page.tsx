import type { ReactNode } from "react";
import { AppShell } from "./app-shell";

export function ProsePage({ eyebrow, title, updated, children }: { eyebrow: string; title: string; updated: string; children: ReactNode }) {
  return (
    <AppShell>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-2 font-display text-5xl">{title}</h1>
      <p className="mt-2 text-sm text-faint">Last updated {updated}</p>
      <div className="mt-10 space-y-8 leading-relaxed text-muted [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-snow [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-snow [&_ul]:mt-3 [&_ul]:space-y-2">
        {children}
      </div>
    </AppShell>
  );
}
