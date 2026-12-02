import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-6xl px-4 py-24">
        <p className="eyebrow">Edition 2026</p>
        <h1 className="mt-4 font-display text-5xl text-gold-foil">The Wrapped Awards</h1>
      </main>
      <SiteFooter />
    </>
  );
}
