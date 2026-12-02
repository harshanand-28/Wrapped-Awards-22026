import type { Metadata } from "next";
import { ProsePage } from "@/components/shared/prose-page";
import { INDEPENDENCE_DISCLAIMER } from "@/components/shared/site-footer";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <ProsePage eyebrow="Privacy" title="Privacy policy" updated="2 December 2026">
      <section>
        <h2>The short version</h2>
        <p>We collect the minimum needed to run your ceremony, keep submissions private to you and your host, never ask for your Spotify password, never send your music data to AI models, and delete your data when you leave or when the host deletes the ceremony.</p>
      </section>
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Hosts:</strong> email address and a password (stored only as a secure hash by our authentication provider), and a display name.</li>
          <li><strong>Guests:</strong> a display name and an anonymous session identifier stored in a browser cookie. An email is only collected if you choose to create an account.</li>
          <li><strong>Submissions:</strong> the Wrapped statistics you provide — top artists, songs and album, listening minutes, percentiles, play counts and optional metadata such as genres, release years and artist countries — along with how each value was obtained (typed, confirmed from a screenshot, or from a link).</li>
          <li><strong>Share links:</strong> if you paste a Wrapped share link we store the cleaned URL and only the public preview text it exposes.</li>
          <li><strong>Operational records:</strong> ceremony events (such as when an award was revealed), host actions (such as overrides, with reasons) and short-lived rate-limit counters.</li>
        </ul>
      </section>
      <section>
        <h2>What we never collect</h2>
        <ul>
          <li>Your Spotify login or password.</li>
          <li>Your screenshots. Text is extracted on your own device; the image files are not uploaded or stored.</li>
          <li>Listening history beyond what you choose to submit.</li>
        </ul>
      </section>
      <section>
        <h2>How it is used</h2>
        <p>Your data is used only to calculate awards with deterministic rules, present the ceremony, and show results. It is not used for advertising, sold, or used to train any model. Music data is not sent to generative AI services.</p>
      </section>
      <section>
        <h2>Who can see it</h2>
        <ul>
          <li>Your full submission is visible to you and the ceremony host.</li>
          <li>Other participants see your display name, and — once revealed or published — your nominations, wins and the statistics shown with them. If the host enables profiles, participants can see your top artists and songs after results are published.</li>
          <li>Published results are visible to anyone with the results link (or publicly, if the host chooses).</li>
          <li>Separate ceremonies never see each other&apos;s data.</li>
        </ul>
      </section>
      <section>
        <h2>Consent, control and deletion</h2>
        <ul>
          <li>You consent to processing when you join a ceremony, and you can withdraw at any time.</li>
          <li>You can edit your submission until the host locks submissions.</li>
          <li>Leaving a ceremony permanently deletes your participation and submission. Hosts can remove participants, which deletes their data too.</li>
          <li>Deleting a ceremony permanently deletes everything associated with it.</li>
        </ul>
      </section>
      <section>
        <h2>Security</h2>
        <p>Data is stored in a managed Postgres database with row-level security. Invitation links use long random tokens, sensitive actions are verified on the server, and requests are rate-limited.</p>
      </section>
      <section>
        <h2>Independence</h2>
        <p>{INDEPENDENCE_DISCLAIMER}</p>
      </section>
    </ProsePage>
  );
}
