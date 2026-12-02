# Architecture & key decisions

## Security model

**The server is the only writer.** Row Level Security gives signed-in users (including anonymous guest sessions) **SELECT-only** access to tightly scoped rows. There are no insert, update or delete policies. The `anon` role (no session at all) has no table privileges. Every mutation goes through a server action or route handler, which:

1. authenticates the caller with `auth.getUser()` (validated with Supabase Auth, not just a cookie),
2. authorises the caller against the ceremony (`requireHost` / `requireParticipant` in `lib/auth/guards.ts`),
3. validates input with Zod, then
4. writes with the service-role client (`lib/supabase/admin.ts`, marked `server-only`).

So the public anon key can't be used to tamper with data through PostgREST. RLS still protects reads as defence in depth, and it also gates Realtime.

What each role can read:

| Data | Host | Participant | Others |
|---|---|---|---|
| Ceremony, participant names | own ceremonies | own ceremony | — |
| Submissions | all in own ceremony | **own only** | — |
| Nominations | ✓ | after reveal / publication, or early if host enabled | — |
| Winners & explanations | ✓ | only after live reveal or publication | — |
| Invite tokens, audit log, event log | ✓ | — | — |
| Published results | ✓ | ✓ | only with private share key, or if public |
| Profiles (top artists and songs) | ✓ | after publication, if enabled | **never** |

The RLS tests (`tests/integration/rls.test.ts`) and the isolation end-to-end tests cover these rules.

Other controls:
- **Invite tokens** are 256-bit random values looked up by SHA-256 hash. The group link can be revoked or regenerated. Personal re-entry links are shown once, single-use, and expire after 7 days.
- **Rate limits** are fixed-window counters in Postgres (`check_rate_limit`, callable only by the service role), applied to register, login, password reset, join, link previews, submissions and live controls. Supabase Auth adds its own limits.
- **Redirect safety:** post-auth `next=` only accepts same-origin relative paths.
- **Security headers:** `nosniff`, `X-Frame-Options: DENY`, HSTS, a strict Referrer-Policy and Permissions-Policy.
- **No secrets in the client:** the service key is only read in `server-only` modules, and a build check greps the client bundles for it.

## Trust model for data

Every statistic and list item records its source: `user_provided`, `screenshot_confirmed`, `authorised_source` or `unverified`.

- OCR runs on the participant's device, so a "screenshot" value is **participant-attested, not proof**. The server can't verify it.
- With "count participant-reported data" **on** (the default), typed and screenshot-confirmed values both count.
- With it **off**, only submissions the host has reviewed and **verified** count. `authorised_source` is reserved for a future official server-side integration; clients can never claim it (Zod rejects it).
- `unverified` values (suggestions never confirmed) are **never** used.
- Statistics only compare against the ceremony's Wrapped edition year.

## Awards engine (`lib/awards`)

The engine is pure and deterministic, with no I/O, randomness, clock or AI. It has 45+ unit tests.

- Each of the 18 awards has eligibility rules, required fields, a calculation, a tie-break rule, a minimum number of eligible people, a minimum coverage share, and commentary templates.
- **No false winners.** Awards without enough comparable data are `unavailable`. Entries below a meaningful bar (for example 0% old songs) can't be nominated.
- **Ties:** competition ranking applies the documented secondary metric first. A remaining tie gives joint winners. Ties of more than three go to the host to resolve, with a reason.
- **Commentary** comes from local templates. A template is only used if every variable it mentions is backed by data, and the choice is a stable hash, not random.
- **Similarity** uses Jaccard over top artists and top songs separately, combined with equal weight over the lists both people supplied. It's labelled *musical similarity*, not compatibility.
- **Metadata** (genres, origin country, release year, Bollywood flag) uses controlled vocabularies, supplied by participants and stored in a ceremony-scoped catalogue. Conflicting metadata from different participants is flagged rather than overwritten. Nationality is never inferred from names.
- **Host decisions** (honorary picks, overrides) are stored on `award_categories`. Generation is a function of *data plus decisions*, so recalculating is always safe. Overrides must choose from the award's eligible ranked entries, and every decision goes to `audit_log`.

## Live ceremony

- `lib/ceremony/live-machine.ts` is a pure state machine (`lobby → opening → [award_intro → nominees… → drumroll → winner]* → finale → ended`), with pause, resume, repeat, skip and end.
- `projectPayload` reduces the full script to **only what has been revealed**. Winners appear only in the `winner` phase. A test asserts that no winner, commentary or participant ID leaks earlier.
- The database row `ceremony_live_state` is authoritative. Host actions POST `{action, version}`. The server validates the action and updates with optimistic concurrency (`where version = expected`), so double clicks and stale tabs are rejected and the latest state is returned. Entering `winner` sets `revealed_at`, which unlocks that winner under RLS.
- **Sync:** clients subscribe to Postgres Changes on that row. The Realtime socket is authenticated with the user's JWT, because the anon role has no grants. Every event, reconnect, tab focus or network-online event triggers a refetch from `GET /api/ceremonies/[id]/live`. A 20-second poll is a safety net. Out-of-order responses are ignored by version.
- **Sound** is synthesised with the Web Audio API: drumroll, fanfare, chimes and a curtain sweep, with no audio files and no licensed music. It's **on by default** and each viewer can mute; the choice is remembered on their device. Browsers need one interaction before audio plays, so the page unlocks audio on the first tap.
- **Reduced motion** is respected through `MotionConfig reducedMotion="user"` and a CSS fallback. Confetti is skipped entirely.

## Spotify links

`lib/spotify` accepts only `https` URLs on an explicit host allowlist (`open.spotify.com`, `www.spotify.com`, `spotify.com`, `spotify.link`, `spotify.app.link`). It rejects credentials, custom ports, IP literals and look-alike domains. Redirects are followed manually (at most 3) and **every hop is re-validated**. Responses are limited to 6 seconds and 512 KB, and must be HTML. Only Open Graph and Twitter `<meta>` preview tags are read, which is the same data a chat app shows. Testing confirmed that public Spotify pages don't contain personal Wrapped statistics, so the UI says so honestly and falls back to screenshots or manual entry. No private endpoints are used.

## Privacy

- Screenshots never leave the device. The OCR worker, WASM core and language data are self-hosted (`public/tesseract`, copied at install), so there are no third-party CDN requests.
- Leaving, being removed, or deleting a ceremony cascades deletes. `prune_music_catalog` removes catalogue rows no longer referenced by any submission.
- Music data is never sent to AI models.

## Why Cache Components is off

Next 16 enables Cache Components by default. Nearly every page here is per-user and permission-checked, so request-time rendering is the correct default. Turning it off removes any chance of caching private ceremony data.
