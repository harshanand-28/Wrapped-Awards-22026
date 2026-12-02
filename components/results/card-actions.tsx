"use client";

import { useState } from "react";
import { Check, Download, Share2 } from "lucide-react";
import { buttonClasses } from "@/components/shared/button";

/** Download the PNG, or share it via the Web Share API (files → link → copy fallback). */
export function CardActions({ pngUrl, shareUrl, title }: { pngUrl: string; shareUrl: string; title: string }) {
  const [status, setStatus] = useState<string>();
  const withParam = (u: string, p: string) => `${u}${u.includes("?") ? "&" : "?"}${p}`;

  async function share() {
    try {
      const res = await fetch(pngUrl);
      const blob = await res.blob();
      const file = new File([blob], "award-card.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text: `${title} — The Wrapped Awards 2026` });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setStatus("Link copied");
      setTimeout(() => setStatus(undefined), 2000);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setStatus("Couldn't share — try downloading instead");
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
      <a href={withParam(pngUrl, "download=1")} download className={buttonClasses("outline", "sm")}>
        <Download className="size-4" aria-hidden />PNG
      </a>
      <button type="button" onClick={share} className={buttonClasses("ghost", "sm")}>
        {status === "Link copied" ? <Check className="size-4" aria-hidden /> : <Share2 className="size-4" aria-hidden />}Share
      </button>
      <span aria-live="polite" className="w-full text-center text-xs text-faint">{status}</span>
    </div>
  );
}
