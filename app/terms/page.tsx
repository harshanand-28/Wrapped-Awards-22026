import type { Metadata } from "next";
import { ProsePage } from "@/components/shared/prose-page";
import { INDEPENDENCE_DISCLAIMER } from "@/components/shared/site-footer";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <ProsePage eyebrow="Terms" title="Terms of use" updated="2 December 2026">
      <section>
        <h2>An entertainment product</h2>
        <p>The Wrapped Awards is a social entertainment app. Awards are light-hearted. Comedy and honorary awards (for example Emotional Damage, Questionable Taste or 2 AM Philosopher) are chosen by people, not measured, and say nothing about anyone&apos;s wellbeing or worth. Musical similarity scores measure overlapping artists and songs only — not personal compatibility.</p>
      </section>
      <section>
        <h2>Your responsibilities</h2>
        <ul>
          <li>Only submit information about your own listening, and only share invitation links with people you want in your ceremony.</li>
          <li>Hosts are responsible for the names, welcome messages and override reasons they enter, and for removing participants on request.</li>
          <li>Don&apos;t use the service to harass anyone, upload unlawful content, or attempt to access ceremonies you weren&apos;t invited to.</li>
        </ul>
      </section>
      <section>
        <h2>Data sources</h2>
        <p>You provide your statistics yourself. Optional link support only reads publicly available preview information from allowed Spotify share URLs and never bypasses any login or protection. Results are only as accurate as the data submitted; unverified values are excluded from calculations.</p>
      </section>
      <section>
        <h2>Availability</h2>
        <p>The service is provided as-is, without warranties. We may change or discontinue features, and may remove content or ceremonies that breach these terms.</p>
      </section>
      <section>
        <h2>Trademarks</h2>
        <p>{INDEPENDENCE_DISCLAIMER}</p>
      </section>
    </ProsePage>
  );
}
