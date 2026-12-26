# HANDOFF — read first, update last

Loaded automatically at session start (`.claude/settings.json` SessionStart
hook). Update it with the `handoff` skill before ending any session that
changed something. Keep it short: state, next steps, blockers. History
belongs in git, plans in `POS-PLAN.md`, rules in `CLAUDE.md`.

Last updated: 2026-12-26 (Opus 5.6 session).

## Where things stand

- **Live** at https://www.maishamatcha.es (Vercel fra1 + Supabase EU), code =
  `c4ab920`: drink photos, redesign, interactive hero, new dashboard, admin
  security layer, passkeys, attack alert, new sign-in screens. CI and the Vercel
  deploy passed; live pages checked. Live admin sign-in not tested (Joel's password).
- **The salon is open** (Mon to Sat 9:30 to 19:00; dairy, oat, almond, coconut milk).
- DNS at GoDaddy: apex only 216.198.79.1 (Vercel 308 to www). Never touch the
  mail A/MX/SPF/DKIM/DMARC records.
- Off until configured: Turnstile (keys), online cards and subscriptions
  (Stripe + Empresa), all email (Resend).
- **Admin**: Joel uses the TEST owner account. Real owner: Invitar a alguien →
  copy the link → password → QR; then untick Activo on the test one (never
  delete). Language: avatar top right → Configuración de Payload → Idioma
  ("Contenido en" is the content language). Custom admin pages need a link in
  `NavShortcuts.tsx` or `EverythingView.tsx`; link previews use `admin.meta`.
- **Lost phone**: backup codes first; last resort (Joel, Supabase SQL editor):
  `update payload.users set totp_secret = null where email = '<email>';`
  `delete from payload.users_sessions where _parent_id = (select id from payload.users where email = '<email>');`
  `delete from payload.passkeys where user_id = (select id from payload.users where email = '<email>');`
  then sign in and scan the new QR straight away.

## In progress: pour film recut (on Joel's Mac, NOT committed, waiting for his OK)

- Why: the pouring fingers looked large and blurry in the hero. Recut from his
  original: cup held still, pouring hand out of frame, light sharpening.
- Uncommitted: new `public/video/pour-cup{,-phone,-scrub}.mp4`,
  `public/images/pour-cup.jpg`; old `pour*.mp4` and `pour-last.jpg` deleted;
  `HeroStage.tsx` (`CUP`), `DrinkStage.tsx`, the HeroStage lines in CLAUDE.md.
  New file names on purpose: /video is cached for a day.
- Checked: tsc, lint, 241 tests (34 files), hero and /crea in Chrome at desktop
  and phone sizes, no location or device data in the media.
- Known: film alone on a wide screen still shows the resting hand (left) and a
  soft fingertip (top right). The hand was not erased: the bowl would float.
- Preview: http://localhost:3001/es (production build, database `maisha`).
- **On his OK**: security-audit skill, `npm run check:secrets`, `npm run check:deps`,
  mark this shipped, commit everything, push; check CI, Vercel, live /es and
  /es/crea; stop port 3001.

## Next

Engineering:
- Dependabot pull requests 1 to 4: go through them, tell Joel which to take.
- Safari and a real iPhone: hero swipes, pouring by hand, low-power mode without
  autoplay, keyboard over forms, passkeys (live only).
- /eventos is fully dynamic (cache, revalidate on change); sticky "Pedir" bar on
  phones once online ordering is on.
- Design NITs left on purpose: footer language switch alone, home repeats
  address/hours, historia sticky glyph ~90px low.

Joel, security (REMIND HIM FIRST):
- **Turnstile keys** (asked 2026-11-10): steps in auto-memory `turnstile-setup.md`.
- /admin/seguridad: a passkey on the Mac and the iPhone, and backup codes.
- Make the GitHub repo private (it is PUBLIC), then check Vercel still deploys.
- Two-step sign-in on Vercel, GitHub, Supabase, GoDaddy, Stripe and email.
- Invite his real owner account. Supabase daily backups. One Vercel WAF
  rate-limit rule on /api/.

Joel, setup and facts:
- Empresa: Mon to Sat 09:30 to 19:00 (the saved row wins over the defaults), NIF,
  legal name, prices, IVA, places, box product, shipping price. Milks almendra
  and coco (admin, or `npm run seed` from his terminal); do they cost extra?
- Legal notice lacks the owner's name and NIF: needed now the salon is open.
  Legal review of the privacy notice.
- "Cata de apertura" is outdated; real event dates, shop products, English content.
- Resend key + audience. Stripe in TEST first (webhook /api/stripe/webhook, the
  events in CLAUDE.md, customer portal), then live.
- Photos: which cup is Uji, Nishio, Kagoshima; dark latte black tea or hojicha;
  are 31/24/28 mango/strawberry/ube; consent of people whose hands show; photos
  of usucha and hojicha.
- Carta: cultivar, harvest, allergens; "Calidad diaria" vs "Para cada día"; OJ
  9,50 / Yuzu 9,80; map pin.
- Gestoría: IVA of the monthly fee, tin and shipping (one rate now); Canarias
  addresses (IGIC) accepted by Stripe "ES".
- Blocked: Stripe Terminal, AEAT submission, R1 to R4 invoices, CafeRadar stamps.

## Video shot list (for the founder)

The best fix for the soft pour. 4K (60 fps for the pour, so it can be slowed),
iPhone on a tripod, exposure locked, side-on at cup height, space around the cup,
daylight, LED strip off, green counter, white wall, 6 to 8 s. Hands only, clean and
dry; hold the bowl from the far side, other hand off the counter. Clips: usucha
whisked in the black bowl (Uji, Nishio, Kagoshima) from above; each as a latte over
ice; hojicha and black tea solo and latte; purée going in (mango, ube); Coconut
Cloud on top; one wide clip of the bar. Same day, stills of the 4 to 6 signature
drinks (side-on and top-down). AirDrop the originals. Then /crea can switch clip per
drink; mock 2 or 3 menu placements before building.

## Environment gotchas

- `npm run db:up` (Docker Desktop running) for dev and tests.
- Node 24: `export PATH=$HOME/.nvm/versions/node/v24.16.0/bin:$PATH`.
- git at `/Applications/Xcode.app/Contents/Developer/usr/bin/git`; no `gh`, no ffmpeg
  (films were cut with Swift/AVFoundation; the tool was temporary, not in the repo).
- Original pour: ~/Downloads/IMG_8264.MOV (1080p60). Never publish it raw (face, GPS).
- Payload Local API scripts: temporary `.tmp-*.mts` in the repo root, run
  with `PAYLOAD_SECRET=... npx tsx`; delete after. Admin screenshots: a
  throwaway owner with a known TOTP secret set by SQL
  (`totp_secret='JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'`, codes from `otpauth`
  in node_modules); delete it, its sessions, totp_attempts and audit rows after.
- Account/subscription UI only shows with Stripe on: run dev with
  placeholder `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` for screenshots.
- Restart `next dev` after payload.config changes; a killed dev server can leave
  a bad `.next`: `rm -rf .next`. Never `npm run build` while `next dev` runs.
- Tests importing admin components: `vi.doMock("@payloadcms/ui", …)` (its
  CSS cannot load in Node). phase1 always runs first (vitest.config.ts).
- e2e: CDP scripts (Node 24), wrap long captures in `timeout`.
- Never ask for or accept production secrets in chat (Vercel / Joel's own
  terminal only). Commits by Joel alone, no co-author trailer; ask before
  each push (push to main deploys).
