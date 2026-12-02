# Deployment runbook (Supabase + Vercel)

> Status: **not yet deployed.** You need your own Supabase and Vercel accounts. Never paste keys into chat or commit them. Enter them only in the providers' dashboards.

## 1. Supabase project

1. Create a project at https://supabase.com/dashboard and pick a region close to your users.
2. Apply the migrations from your machine:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push          # applies supabase/migrations/*
   ```
3. Go to **Authentication → Sign In / Providers**:
   - **Email**: enabled. Turn **Confirm email** on for production.
   - **Allow anonymous sign-ins**: **enabled**. Invited guests join through anonymous sessions.
   - **Allow manual linking**: enabled, so guests can upgrade to a full account.
   - Minimum password length: 8.
4. Go to **Authentication → URL Configuration**:
   - Site URL: `https://<your-domain>`
   - Redirect URLs: `https://<your-domain>/**`, plus your Vercel preview pattern (for example `https://*-<team>.vercel.app/**`).
5. Go to **Authentication → Emails**. Configure **custom SMTP** (Resend, Postmark, SES and so on). The built-in sender is heavily rate-limited and not meant for production. Optionally brand the confirmation and reset templates. The links already point to `/auth/confirm`.
6. Go to **Authentication → Rate Limits** and review the anonymous sign-in limit (per IP per hour). A party on one Wi-Fi network can have 20 guests on the same IP, so allow at least 30.
7. **CAPTCHA:** don't enable it yet. The forms don't send captcha tokens, so enabling it would block sign-ups and joins. Adding Turnstile or hCaptcha is listed as future work.
8. **Realtime:** the migrations add `ceremony_live_state` and `ceremonies` to the `supabase_realtime` publication. Check under **Database → Publications**.
9. **Storage:** no buckets are needed. Screenshots are processed on-device and never uploaded, and award cards are rendered on demand.
10. From **Project Settings → API**, copy the Project URL, the `anon` (publishable) key and the `service_role` key. You'll paste these into Vercel only.

## 2. Vercel

1. Push this repository to GitHub, then **Import Project** in Vercel. The framework is detected as Next.js and the defaults are fine. `npm install` runs the postinstall step that copies the OCR assets.
2. Add environment variables for Production and Preview:
   | Name | Value | Exposure |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL | public |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key | public |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key | **server only, never prefix with NEXT_PUBLIC** |
   | `NEXT_PUBLIC_APP_URL` | `https://<your-domain>` (for previews, the preview URL) | public |
3. Deploy a **preview** first.

## 3. Smoke test (preview, then production)

Use real devices: one laptop as host, two phones as guests.

- [ ] Landing page loads; `/demo` plays through the finale
- [ ] Register a host; the confirmation email arrives and the link signs you in
- [ ] Password reset email works
- [ ] Create a ceremony and copy the invitation link
- [ ] Phone A joins with no account; phone B joins
- [ ] Phone A submits from a real Wrapped screenshot (check the values, confirm); phone B types its data
- [ ] Host reviews a submission, locks submissions, calculates, approves and locks awards
- [ ] Both phones open the lobby; host starts; every screen follows each step within about a second
- [ ] Turn phone B's Wi-Fi off and on mid-show; it recovers to the current step
- [ ] Sound plays after the first tap; muting works
- [ ] End the show and publish; the Hall of Fame loads, a PNG card downloads, and Share works on mobile
- [ ] The private results link works in a private window; the same URL without `?k=` shows 404
- [ ] A second host account can't open the first ceremony's URLs (404)

## 4. Production

Point your domain at Vercel, update the Supabase Site URL and redirect URLs, set `NEXT_PUBLIC_APP_URL`, redeploy, then repeat the smoke test.

## Before launch

- Review Spotify's current Developer Terms and trademark guidelines. The app only uses the word "Spotify" to identify the input source, uses no Spotify logos or artwork, and shows an independence disclaimer in the footer, privacy policy and terms.
- Have the privacy policy and terms reviewed for your jurisdiction (GDPR and similar laws apply if you have EU users).
- Consider adding CAPTCHA on sign-up and join, and error monitoring.
