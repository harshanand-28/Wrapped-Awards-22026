import type { ReactNode } from "react";
import { Logo } from "@/components/shared/logo";
import { StageBackdrop } from "@/components/shared/stage-backdrop";

export function AuthShell({ eyebrow, title, subtitle, children, footer }: { eyebrow: string; title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <StageBackdrop intensity="soft" />
      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main id="main" className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <p className="eyebrow text-center">{eyebrow}</p>
          <h1 className="mt-3 text-center font-display text-4xl leading-tight">{title}</h1>
          {subtitle ? <p className="mx-auto mt-3 max-w-sm text-center text-muted">{subtitle}</p> : null}
          <div className="panel mt-8 p-6 sm:p-8">{children}</div>
          {footer ? <div className="mt-6 text-center text-sm text-muted">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
