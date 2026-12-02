# Development checklist

Legend: ✅ implemented and tested · 🟡 implemented, partly tested or with known limits · ⛔ blocked (needs external accounts or decisions) · ⬜ not started

Tests: **U** = unit (Vitest) · **I** = integration against real local Postgres/Auth · **E** = Playwright end-to-end (desktop; core flows also at phone size)

## Core functionality (Part P)

| Requirement | Status | Evidence |
|---|---|---|
| A visitor can register | ✅ | E `core-flow` |
| A host can create a ceremony | ✅ | E `core-flow` |
| A host can invite participants (link, replace link, personal re-entry link) | ✅ | E `core-flow` (replace link invalidates old one) |
| 10–20 participants can join | ✅ | E `full-ceremony` (10 guests on separate contexts); capacity enforced atomically (I `rls`) |
| A participant can submit information | ✅ | E `submissions`, `full-ceremony` |
| Screenshot and manual entry work independently of Spotify link extraction | ✅ | E `submissions` (real on-device OCR of a rendered card; no upload made) |
| A participant can edit before locking | ✅ | E `submissions` |
| Host can generate nominations | ✅ | E `full-ceremony` |
| Award engine is deterministic | ✅ | U (identical output; order-independent) |
| Missing data doesn't create false winners | ✅ | U (unavailable awards, zero-score exclusion, coverage); E (Music Royalty unavailable) |
| Ties handled correctly | ✅ | U (joint winners, documented tie-breaks, large ties → host); host tie resolution in review UI |
| Host can review and lock awards | ✅ | E `full-ceremony` (approve, override with reason, honorary pick, lock) |
| Live ceremony works across multiple devices | ✅ | E `full-ceremony` (host + 3 audience devices: two via Realtime, one with WebSockets blocked syncing via the 3-second fallback poll) |
| Participants reconnect to the correct state | ✅ | E `full-ceremony` (reload mid-show, including paused state) |
| Self-paced mode works | ✅ | E `full-ceremony`, `/demo` |
| Results can be published | ✅ | E `full-ceremony` |
| Award cards can be downloaded | ✅ | E `full-ceremony` (PNG signature, attachment header) |
| Separate ceremonies stay isolated | ✅ | I `rls`; E `quality` (second host gets 404 on every route) |

## UI and accessibility

| Requirement | Status | Evidence |
|---|---|---|
| Responsive mobile layout | ✅ | E mobile project (Pixel 7) for core flows; manual screenshots at 390px with no horizontal overflow |
| Desktop layout | ✅ | Screenshots at 1280–1440px |
| Keyboard navigation | ✅ | E `quality` (skip link, CTA via keyboard); host live shortcuts (→/Space, P, R, S) |
| Colour contrast and semantics | ✅ | E `quality`: axe WCAG 2.1 AA, no serious or critical violations on 8 public pages and 5 host pages |
| Reduced motion | ✅ | E `quality` (no confetti with reduce; positive control without) |
| Loading, error, empty and confirmation states | ✅ | `loading.tsx`, `error.tsx`, `not-found.tsx`; empty states on dashboards; confirm dialogs on destructive actions |

## Security

| Requirement | Status | Evidence |
|---|---|---|
| Participants can't edit others' submissions | ✅ | I `rls` (no write grants); server derives the participant from the session |
| Participants can't reveal unpublished results | ✅ | I `rls` (winners hidden until reveal); U (payload projection never leaks winners); E (results "still sealed") |
| Non-hosts can't control the ceremony | ✅ | E (forged participant POST → 403); state machine validated server-side |
| Invitation tokens can't be guessed | ✅ | 256-bit random, hashed lookup, revocable; personal links single-use and expiring |
| Unauthorised users can't access private data | ✅ | I `rls`; E isolation tests; results require membership, public visibility or a timing-safe share-key check |
| Uploaded files are validated | ✅ | U (magic bytes, type, size, count); files are never uploaded at all |
| Secrets never reach frontend bundles | ✅ | `server-only` guard; bundle grep for the service key after build |
| SSRF protection on link fetching | ✅ | U (allowlist, per-hop redirect validation, IP and look-alike rejection) |
| Rate limits | ✅ | I `rate-limit`; applied to auth, join, link preview, submissions, live controls |

## Product features

| Feature | Status | Notes |
|---|---|---|
| Landing page (hero, how it works, categories, modes, example cards, FAQ, privacy) | ✅ | |
| Auth: register / login / logout / reset / protected routes / guest upgrade | ✅ | Reset and confirmation links need SMTP in production (⛔ until configured) |
| Ceremony settings, delete, remove participant, re-send link | ✅ | |
| Participant dashboard (status, profile, categories, early nominations, countdown, live access, results, leave) | ✅ | |
| Spotify link adapter | 🟡 | Works and is safe. **Limitation:** public Spotify pages expose only generic preview metadata, so stats usually come from screenshots or manual entry (the UI says so). |
| OCR | 🟡 | Tested on a synthetic summary card. Accuracy on real Wrapped designs varies with layout and fonts. Every value needs participant confirmation. |
| Music metadata (genres, country, release year, Bollywood) | 🟡 | Participant-supplied, controlled vocabulary; conflicts are flagged. **Not built:** a host screen to edit or resolve conflicting metadata (conflicts keep the first value). |
| All 18 award categories | ✅ | Computed, host-selected or group-voted, per the spec |
| Participant voting | ✅ | E `voting` (secret ballots, no self-votes, votes decide winner) |
| Live ceremony (opening, nominees, envelope, trophy, confetti, commentary, finale) | ✅ | |
| Sound (original Web Audio, on by default, mute per viewer) | ✅ | Browsers need one interaction first; the "Tap anywhere for sound" hint handles this |
| Self-paced, Hall of Fame, leaderboard, group stats, similarity rankings, profiles | ✅ | |
| PNG cards, Web Share API, copy-link fallback | ✅ | |
| Demo ceremony (clearly labelled fictional data) | ✅ | |
| Privacy policy, terms, independence disclaimer | ✅ | Needs legal review before launch |

## Deployment

| Step | Status |
|---|---|
| `.env.example`, deployment runbook | ✅ |
| Supabase project, migrations, auth URLs, SMTP | ⛔ needs your Supabase account |
| Vercel import, env vars, preview, smoke test, production | ⛔ needs your Vercel account and a GitHub repository |

## Future work

- Host metadata editor for resolving catalogue conflicts
- CAPTCHA (Turnstile or hCaptcha) on sign-up and join
- E2E coverage for password reset (verifiable locally via Mailpit)
- Optional official Spotify OAuth "top items" as an `authorised_source` (only within Spotify's terms; it doesn't provide annual Wrapped data)
