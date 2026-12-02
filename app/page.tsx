import { ClipboardList, Lock, MonitorPlay, Radio, Send, ShieldCheck, Sparkles, Trophy, Users } from "lucide-react";
import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";
import { ButtonLink } from "@/components/shared/button";
import { Reveal } from "@/components/shared/reveal";
import { Hero } from "@/components/landing/hero";
import { AwardCard } from "@/components/awards/award-card";
import { AWARD_DEFINITIONS, GROUP_LABELS, type AwardGroup } from "@/lib/awards/catalog";

const STEPS = [
  { Icon: Sparkles, title: "Create a ceremony", body: "Name it, choose live or self-paced, and get a private invitation link." },
  { Icon: Send, title: "Invite your friends", body: "Up to 20 people join from the link — no account or app needed." },
  { Icon: ClipboardList, title: "Submit your Wrapped", body: "Upload screenshots, paste a share link, or type your stats in. Everyone confirms their own data." },
  { Icon: Trophy, title: "Let the envelopes open", body: "The app calculates nominees and winners. You host the show." },
];

const GROUP_STYLE: Record<AwardGroup, string> = {
  prestige: "text-gold",
  comedy: "text-pink",
  personality: "text-ember",
  group: "text-gold-light",
};

const FAQ = [
  { q: "Do my friends need an account?", a: "No. Guests join from your invitation link with just a display name. They can create an account later if they want to keep their awards across devices. Hosts need an account." },
  { q: "Does it connect to my Spotify account?", a: "No login to Spotify is required, and we never ask for your Spotify password. You provide your Wrapped stats yourself — via screenshots (read on your own device), a share link, or typing them in — and you confirm every value before it's used." },
  { q: "How are winners decided?", a: "Data-based awards are calculated by deterministic, documented rules — the same data always gives the same result. Honorary awards (like Emotional Damage) are chosen by the host or a group vote, and are always labelled as such. Ties are shared, never decided at random." },
  { q: "What if someone's data is missing?", a: "Every field can be marked “Not available”. Missing statistics are never guessed. If too few people have comparable data for an award, that award is marked unavailable rather than handing out a fake trophy." },
  { q: "Is AI used to analyse my music?", a: "No. Your music data is never sent to AI models. Awards use plain application code, and commentary comes from hand-written templates that only mention data you supplied." },
  { q: "How many people can take part?", a: "Each ceremony supports 2–20 participants. It's best with 10–20 friends — group awards like the Most Compatible Duo need at least three people with comparable data." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Hero />

        <section id="how-it-works" className="scroll-mt-20 border-t border-white/5 bg-plum/40 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <p className="eyebrow">How it works</p>
              <h2 className="mt-3 max-w-2xl font-display text-4xl sm:text-5xl">From group chat to red carpet in four steps.</h2>
            </Reveal>
            <ol className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ Icon, title, body }, i) => (
                <li key={title}>
                  <Reveal delay={i * 0.08} className="panel h-full p-6">
                    <div className="flex items-center gap-3">
                      <span className="stat-number text-3xl text-gold/70">0{i + 1}</span>
                      <Icon className="size-5 text-pink" aria-hidden />
                    </div>
                    <h3 className="mt-5 font-display text-2xl">{title}</h3>
                    <p className="mt-2 text-muted">{body}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="awards" className="scroll-mt-20 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <p className="eyebrow">The categories</p>
              <h2 className="mt-3 max-w-2xl font-display text-4xl sm:text-5xl">Eighteen trophies. Zero mercy.</h2>
              <p className="mt-4 max-w-2xl text-muted">Prestige honours for the devoted, comedy awards for the chaotic, and group awards that measure who really shares your taste.</p>
            </Reveal>
            <div className="mt-14 grid gap-10 md:grid-cols-2">
              {(["prestige", "comedy", "personality", "group"] as AwardGroup[]).map((g) => (
                <Reveal key={g}>
                  <h3 className={`text-sm font-semibold uppercase tracking-[0.25em] ${GROUP_STYLE[g]}`}>{GROUP_LABELS[g]} awards</h3>
                  <ul className="mt-4 divide-y divide-white/5 border-y border-white/5">
                    {AWARD_DEFINITIONS.filter((d) => d.group === g).map((d) => (
                      <li key={d.key} className="py-4">
                        <p className="font-display text-xl">{d.name}</p>
                        <p className="mt-1 text-sm text-muted">{d.description}</p>
                      </li>
                    ))}
                  </ul>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="modes" className="border-t border-white/5 bg-plum/40 py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <p className="eyebrow">Two ways to celebrate</p>
              <h2 className="mt-3 max-w-2xl font-display text-4xl sm:text-5xl">Gather everyone live, or let them explore.</h2>
            </Reveal>
            <div className="mt-14 grid gap-6 md:grid-cols-2">
              <Reveal>
                <div className="panel relative h-full overflow-hidden p-8">
                  <div aria-hidden className="absolute -right-10 -top-10 size-48 rounded-full bg-pink/20 blur-3xl" />
                  <Radio className="size-7 text-pink" aria-hidden />
                  <h3 className="mt-5 font-display text-3xl">Live ceremony</h3>
                  <p className="mt-3 text-muted">You hold the remote. Every screen — phones, laptops, the TV — shows the same moment: nominees, the drumroll, the envelope, the winner. Reconnect anytime and pick up exactly where the show is.</p>
                </div>
              </Reveal>
              <Reveal delay={0.1}>
                <div className="panel relative h-full overflow-hidden p-8">
                  <div aria-hidden className="absolute -right-10 -top-10 size-48 rounded-full bg-gold/15 blur-3xl" />
                  <MonitorPlay className="size-7 text-gold" aria-hidden />
                  <h3 className="mt-5 font-display text-3xl">Self-paced</h3>
                  <p className="mt-3 text-muted">Publish the results and everyone flips through the awards at their own pace — every category, nominee, explanation and group statistic, plus a Hall of Fame.</p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section id="cards" className="py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <p className="eyebrow">Made to be shared</p>
              <h2 className="mt-3 max-w-2xl font-display text-4xl sm:text-5xl">Every winner gets a trophy card.</h2>
              <p className="mt-4 max-w-2xl text-muted">Download a portrait PNG for your stories or share a link. These are examples — yours will be built from your group&apos;s real results.</p>
            </Reveal>
            <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              <Reveal><AwardCard example awardName="The Main Character Award" winnerName="The friend with headphones" stat="74,210 minutes" commentary="The rest of us were just extras in their film." ceremonyName="Your ceremony" /></Reveal>
              <Reveal delay={0.08}><AwardCard example tone="energy" awardName="The Group DJ Award" winnerName="Whoever holds the aux" stat="23 shared picks" commentary="The aux cord has chosen its keeper." ceremonyName="Your ceremony" /></Reveal>
              <Reveal delay={0.16}><AwardCard example awardName="The Musical Legend Award" winnerName="Your group's legend" commentary="And the Musical Legend of 2026 is… take a bow." ceremonyName="Your ceremony" /></Reveal>
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-t border-white/5 bg-plum/40 py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <Reveal>
              <p className="eyebrow">FAQ</p>
              <h2 className="mt-3 font-display text-4xl sm:text-5xl">Questions from the audience</h2>
            </Reveal>
            <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
              {FAQ.map(({ q, a }) => (
                <details key={q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-snow [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden className="text-2xl text-gold transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-muted">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="privacy" className="py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="panel grid gap-10 p-8 md:grid-cols-[1fr_1.4fr] md:p-12">
              <div>
                <ShieldCheck className="size-8 text-gold" aria-hidden />
                <h2 className="mt-4 font-display text-4xl">Your data, handled with care.</h2>
                <ButtonLink href="/privacy" variant="outline" className="mt-6">Read the privacy policy</ButtonLink>
              </div>
              <ul className="grid gap-5 sm:grid-cols-2">
                {[
                  { Icon: Lock, t: "Private by default", b: "Submissions are visible only to you and your host. Winners stay sealed until they're revealed." },
                  { Icon: MonitorPlay, t: "Screenshots stay on your device", b: "Text is read in your browser. The images themselves are never uploaded or stored." },
                  { Icon: Users, t: "You're in control", b: "Edit until the host locks submissions, leave anytime, and your data is deleted with you." },
                  { Icon: ShieldCheck, t: "No passwords, no AI", b: "We never ask for your Spotify login, and music data is never sent to AI models." },
                ].map(({ Icon, t, b }) => (
                  <li key={t}>
                    <Icon className="size-5 text-pink" aria-hidden />
                    <p className="mt-2 font-semibold">{t}</p>
                    <p className="mt-1 text-sm text-muted">{b}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-t border-white/5 py-28 text-center">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(215,181,109,0.15),transparent_60%)]" />
          <div className="relative mx-auto max-w-3xl px-4">
            <h2 className="font-display text-5xl sm:text-6xl">The envelope, please.</h2>
            <p className="mx-auto mt-4 max-w-lg text-muted">Set up your ceremony in two minutes. Your friends will do the rest — whether they like it or not.</p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink href="/create" size="lg">Create your ceremony</ButtonLink>
              <ButtonLink href="/demo" size="lg" variant="outline">Watch the demo ceremony</ButtonLink>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
