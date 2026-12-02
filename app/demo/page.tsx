import type { Metadata } from "next";
import Link from "next/link";
import { SelfPaced } from "@/components/results/self-paced";
import { demoScript } from "@/lib/ceremony/demo";

export const metadata: Metadata = {
  title: "Demo ceremony",
  description: "A demonstration Wrapped Awards ceremony with fictional people and invented data.",
};

export default function DemoPage() {
  const script = demoScript();
  return (
    <SelfPaced
      script={script}
      exitHref="/"
      exitLabel="Home"
      banner={
        <p role="note" className="rounded-full border border-ember/40 bg-plum/90 px-4 py-1.5 text-center text-xs text-ember backdrop-blur">
          Demo ceremony — fictional people and invented data, scored by the real awards engine.{" "}
          <Link href="/create" className="underline">Host your own</Link>
        </p>
      }
    />
  );
}
