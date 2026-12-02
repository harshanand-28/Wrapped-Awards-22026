# The Wrapped Awards 2026

> *Your music defines your year. Your friends decide your fate.*

A multi-tenant social web app that turns a friend group's year-in-music into an awards night. A host creates a ceremony and invites 2–20 friends. Everyone submits their Wrapped stats (screenshots read on-device, a share link, or manual entry). A deterministic engine calculates 18 awards. The host then runs a synchronised live ceremony, publishes a self-paced Hall of Fame, or does both.

The Wrapped Awards is an independent entertainment project and is not affiliated with, endorsed by or sponsored by Spotify.

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript strict |
| Styling / motion | Tailwind CSS v4, Framer Motion, Lucide icons |
| Data / auth | Supabase Postgres, Auth (email + anonymous guest sessions), Realtime |
| Validation | Zod (client + server) |
| OCR | tesseract.js, **self-hosted** and run entirely in the browser |
| Images | `next/og` (Satori) for 1080×1350 PNG award cards |
| Tests | Vitest (unit + DB integration), Playwright (end-to-end, axe accessibility) |
| Hosting | Vercel + Supabase |

## Quick start (local)

Prerequisites: Node 22+, Docker running (for the local Supabase stack).

```bash
npm install                 # also copies OCR assets into public/tesseract (postinstall)
npm run db:start            # starts local Supabase (Postgres, Auth, Realtime, Mailpit)
npm run db:reset            # applies supabase/migrations
npx supabase status -o env  # copy API_URL / ANON_KEY / SERVICE_ROLE_KEY into .env.local
cp .env.example .env.local  # then fill in the values
npm run dev                 # http://localhost:3000
```

`.env.local` for local development:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY from supabase status>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY from supabase status>
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Locally, email confirmation is off and emails go to Mailpit at http://127.0.0.1:54324.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `npm run typecheck` | ESLint, `tsc --noEmit` |
| `npm test` | Unit tests (engine, parser, validation, state machine, SSRF guard…) |
| `npm run test:integration` | Row Level Security tests against the local database |
| `npm run test:e2e` | Playwright: full flows on desktop, plus a phone-sized smoke run (needs `npm run build` first) |
| `npm run db:types` | Regenerates `types/database.ts` from the local schema |

If your environment ships its own Chromium, set `PW_CHROMIUM_PATH=/path/to/chrome` for Playwright.

## How it works

1. **Create.** A host with an account creates a ceremony. The app creates its award instances, a live-state row and a revocable group invite link.
2. **Join.** Guests open the link, enter a display name and give consent. They get an anonymous Supabase session, so no account is needed. They can upgrade to a full account later and keep their data.
3. **Submit.** Guests can use screenshots (OCR in the browser; images are never uploaded), a share link (public preview metadata only), or manual entry. Every value records its source. Suggestions stay *unverified* until the participant confirms them.
4. **Lock and calculate.** The host locks submissions. The engine runs and nominations and winners are materialised. The host can review, override (choosing only eligible entries and giving a recorded reason), pick honorary winners, open honorary awards to a group vote, approve, and lock.
5. **Present.** The **live** show is driven by the host and synchronised to every screen through the database plus Supabase Realtime. In **self-paced** mode, the host publishes and everyone browses at their own pace. Results go to a Hall of Fame with downloadable PNG trophy cards.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the security model and design decisions, [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) to go live, and [`docs/CHECKLIST.md`](docs/CHECKLIST.md) for the status of each feature.

## Project layout

```
app/                     routes (landing, auth, create, join, dashboard, ceremony/[slug]/…, api/…)
components/              landing, auth, host, participant, submission, ceremony (stage), results, shared
lib/awards/              ★ pure awards engine: catalogue, eligibility, ranking, commentary, leaderboard
lib/compatibility/       Jaccard similarity
lib/ceremony/            live state machine, script, sound, guards, invites, results access, demo data
lib/extraction/          OCR runner, Wrapped text parser, image validation
lib/spotify/             share-URL validation + SSRF-safe public preview reader
lib/submissions/         editor state model, save action, catalogue upserts
lib/security/            tokens, slugs
lib/supabase/            browser / server / service-role clients, proxy session refresh
supabase/migrations/     schema, RLS, functions
tests/unit|integration|e2e
```
