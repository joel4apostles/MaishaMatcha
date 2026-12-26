# HANDOFF — read first, update last

Loaded automatically at session start (`.claude/settings.json` SessionStart
hook). Update it with the `handoff` skill before ending any session that
changed something. Keep it short: state, next steps, blockers. History
belongs in git, plans in `POS-PLAN.md`, rules in `CLAUDE.md`.

Last updated: 2026-12-26 (Opus 5.6 session).

## Where things stand

- **Production live** on Supabase (EU) + Vercel at https://www.maishamatcha.es
  (2026-11-12: GoDaddy "WebsiteBuilder Site" A record + Coming Soon page
  removed; apex = only 216.198.79.1, Vercel 308 apex → www. Keep the mail
  A/MX/SPF/DKIM/DMARC records at GoDaddy.)
  anon/authenticated have no usage on the `payload` schema (2026-11-07).
- **The salon is open** (since 2026-11-07; Mon to Sat 9:30 to 19:00, closed
  Sunday; milks: dairy, oat, almond, coconut). The site no longer says "before the opening".
- **Redesign (2026-12-25)**: photos to the screen edge, shared `PageOpening`,
  one left edge and one middle line (`--axis`), /crea with the film and drink
  photos, slow camera drift. Rules in
  CLAUDE.md (page frame, motion) and the maisha-brand skill. The founder checks
  alignment at desktop width and wants the hairline under split photos.
  Checked in Chrome only: Safari and a real iPhone still to test.
- **Admin sign-in is two-step** (`payload-totp`, forceSetup; see CLAUDE.md).
  Backup codes come first for a lost phone; the SQL below is the last resort.
  Joel uses the TEST owner account. Real owner: sidebar Atajos → Invitar a
  alguien → copy the link (until Resend) → set password → scan QR; then untick Activo
  on the test account (never delete). Admin language: avatar top right →
  Configuración de Payload → Idioma ("Contenido en" = CONTENT language).
  Custom admin pages (/admin/cajas, /admin/invitar) need a sidebar link in
  `cms/components/NavShortcuts.tsx` or `EverythingView.tsx`. Admin link previews (WhatsApp) use
  `admin.meta` in payload.config.ts: Spanish, brand voice.
  **Lost phone** (Joel, Supabase SQL editor):
  `update payload.users set totp_secret = null where email = '<email>';`
  `delete from payload.users_sessions where _parent_id = (select id from payload.users where email = '<email>');`
  `delete from payload.passkeys where user_id = (select id from payload.users where email = '<email>');`
  then sign in and scan the new QR straight away.
- **Monthly subscription box + subscriber events** (2026-11-09, CLAUDE.md):
  one fixed product, pickup at the bar or posted in Spain, /admin/cajas,
  events for founders + paid-up subscribers, event types. OFF until Empresa
  is filled and Stripe keys exist.
- **Till, admin, waitlist** (2026-11-12/13): Barra v2, admin in paper and ink,
  waitlist stored first with double opt-in. Details in CLAUDE.md.
- **Subscriber welcome email** (2026-11-12, `premiumWelcomeEmail`): once per
  subscription when it turns active; sends only once Resend is set.
- **Security audit 2026-11-09**: three reviewers + mechanical checks; every
  finding fixed and live (details and the one accepted baseline in
  CLAUDE.md). Then: shared rate limits in Postgres (locked-down SECURITY
  DEFINER `payload.rate_limit_hit`) and Cloudflare Turnstile (off until keys).
  Vercel Firewall (DDoS, Hobby: 3 custom rules, 1 rate-limit rule) is the
  outer layer; app-level checks stay necessary.
- 241 tests pass (34 files); phase1 always runs first (vitest.config.ts).

## Next

- **Joel, after the photo release**: in /admin Empresa set Mon to Sat, 09:30 to
  19:00 (the saved row wins over the new defaults); add the milks almendra and
  coco (or run `npm run seed` against production from his own terminal).
  Confirm they cost nothing extra, that photos 31/24/28 are mango/strawberry/
  ube, and that the people whose hands show agree.
  "Cata de apertura" event is outdated. The legal notice still lacks the
  owner's identity (name, NIF): needed now that the salon is open.
- **Joel (photos)**: which cup is Uji, Nishio, Kagoshima; is the dark latte
  black tea or hojicha (he said everything is matcha or tea); photos of usucha
  and hojicha. The original pour is ~/Downloads/IMG_8264.MOV (1080p60).
- **Dashboard and security layer (2026-12-25): shipped 2026-12-26.**
  After the deploy: existing accounts enter the code again for sensitive
  actions and see one new-device notice; each owner creates backup codes in
  /admin/seguridad. Alerts by email only once Resend is set (they show in Hoy).
- **Passkeys and attack alert (2026-12-26): shipped
  2026-12-26.** Touch ID tried by Joel on his Mac: passed. Same release: new sign-in
  screens (form left, salon photo right, framed fields, errors under the field;
  `.template-minimal` in custom.scss, `LoginTitle`).
  Each owner adds a passkey in
  /admin/seguridad on each device (iPhone can only be tested live).
- GitHub CI passes again since 44f659a. The repo is PUBLIC: Joel was advised to
  make it private. Open Dependabot proposals 1 to 4 still to go through.
- **Interactive hero (2026-12-26): shipped 2026-12-26.** Joel approved
  the mock and asked for left/right swipes. Still to test on Safari and a real
  iPhone (swipe, blob seeking, low-power mode without autoplay).
- **REMIND JOEL FIRST (asked 2026-11-10): Turnstile keys.** Steps in auto-memory
  `turnstile-setup.md` (Cloudflare widget → 2 Vercel env vars, Production →
  redeploy → test waitlist + sign-in). Drop this line once he confirms.
- Joel (setup): Turnstile keys (Cloudflare → Turnstile
  → Add widget, hostname www.maishamatcha.es, Managed → Vercel
  NEXT_PUBLIC_TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY, Production,
  redeploy); invite his real owner account; Stripe in TEST mode first
  (webhook https://www.maishamatcha.es/api/stripe/webhook, the 8 events in
  CLAUDE.md, customer portal), then live; Resend key + audience (also makes
  invitations and "forgot password" email out); Empresa (NIF, legal name,
  founding/monthly prices, IVA, places, open days, box product, shipping
  price); shop products with photos; real event dates; English content.
- Joel (gestoría): IVA of the monthly fee, the tin and shipping (one rate for
  all lines now); Canarias addresses (IGIC) accepted by Stripe "ES".
- Joel (facts): cultivar, harvest, allergens; "Calidad diaria" vs "Para cada
  día"; OJ 9,50 / Yuzu 9,80; map pin.
- Performance 2026-11-12: DONE functions in fra1 (vercel.json, Supabase is
  eu-central-1), client translations allowlist (i18n/clientMessages.ts, 9.9 KB
  not 29.7 KB), brush kanji subset font (lib/brushGlyphs.ts, CSS 101 KB to
  7 KB). Live check: x-vercel-id cdg1::fra1, /eventos warm 0.25 to 0.43 s
  (was 0.6 to 2.8 s). LEFT: /eventos fully dynamic (cache with revalidation
  on change).
- Engineering: real-iPhone keyboard test; legal review of the privacy notice; sticky
  "Pedir" bar on phones once online ordering is on. Optional: one Vercel WAF
  rate-limit rule on /api/ as an outer layer.
- Design NITs left on purpose: footer language switch alone, home repeats
  address/hours, historia sticky glyph ~90px low.
- Blocked on founder: Stripe Terminal, AEAT submission, R1 to R4 invoices,
  CafeRadar stamps.

## Video shot list (for the founder)

Green tile counter, white wall, daylight, LED strip off, hands only, iPhone
on a tripod, 4K 30fps, exposure locked, side-on at cup height, 6 to 8 s:
usucha whisked in the black bowl (Uji, Nishio, Kagoshima) from above; each
as a latte over ice and milk in the Maisha cup; hojicha and black tea solo
and latte; purée going in (mango, ube); Coconut Cloud on top; one wide clip
of the bar. Same day, STILLS of the signature drinks only (Uji, Nishio, Kagoshima,
ube latte, one with Coconut Cloud, maybe hojicha): same setup, side-on at
cup height plus one top-down each; the rest of the carta stays text +
swatches (founder agreed 2026-11-12). AirDrop the originals. Then /crea can
switch clip per drink, and mock 2 or 3 menu placements before building.

## Environment gotchas

- Postgres for dev/tests: `npm run db:up` (Docker Desktop running).
- Node 24: `export PATH=$HOME/.nvm/versions/node/v24.16.0/bin:$PATH`.
- git at `/Applications/Xcode.app/Contents/Developer/usr/bin/git`.
- Payload Local API scripts: temporary `.tmp-*.mts` in the repo root, run
  with `PAYLOAD_SECRET=... npx tsx`; delete after. Admin screenshots: a
  throwaway owner with a known TOTP secret set by SQL
  (`totp_secret='JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'`, codes from `otpauth`
  in node_modules); delete it, its sessions, totp_attempts and audit rows after.
- Account/subscription UI only shows with Stripe on: run dev with
  placeholder `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` for screenshots.
- Restart `next dev` after payload.config changes (plugins, translations);
  a killed dev server can leave a bad `.next`: `rm -rf .next`.
- Tests importing admin components: `vi.doMock("@payloadcms/ui", …)` (its
  CSS cannot load in Node).
- e2e: CDP scripts (Node 24), wrap long captures in `timeout`.
- Never ask for or accept production secrets in chat (Vercel / Joel's own
  terminal only). Commits by Joel alone, no co-author trailer; ask before
  each push (push to main deploys). Never `npm run build` while `next dev`
  runs.
