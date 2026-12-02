import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

export function AppShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader variant="app" />
      <main id="main" className={`mx-auto w-full flex-1 px-4 py-10 sm:px-6 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function PageHeading({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h1 className="mt-2 font-display text-4xl leading-tight sm:text-5xl">{title}</h1>
      {children ? <div className="mt-3 max-w-2xl text-muted">{children}</div> : null}
    </div>
  );
}
