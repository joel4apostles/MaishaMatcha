# HANDOFF — read first, update last

Loaded automatically at session start (`.claude/settings.json` SessionStart
hook). Update it with the `handoff` skill before ending any session that
changed something. Keep it short: state, next steps, blockers. History
belongs in git, plans in `POS-PLAN.md`, rules in `CLAUDE.md`.

Last updated: 2026-12-29 (Opus 5.6 session).

## Where things stand

- **Live** at https://www.maishamatcha.es (Vercel fra1 + Supabase EU), code =
  `main`: drink photos, redesign, scroll scenes, written characters, interactive hero with the recut pour film, new dashboard, admin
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

## Last shipped: scenes, new pages, written characters (2026-12-29, Joel approved)

- Home: cup by layers, drink gallery and picker, El espacio scene, new Manifiesto. Carta:
  one matcha at a time, sticky links. Historia in three acts. Photos travel between pages.
  Brush characters written stroke by stroke. Hero and footer untouched. Rules: CLAUDE.md
  "Scenes and page transitions" and "Brush characters", brand skill.
- Copy that only described photos became brand lines (rule in the brand skill).
- Turnstile: started 2026-12-29, Joel is on step 1 of 5 (opening Cloudflare).
- Phone pass the same day: ten public pages at six sizes (320 to 768, and sideways). A photo
  frame used by Scene must stay `relative overflow-clip`, or it is blank without scroll scenes.
- Tested in Chrome only. Cups confirmed by Joel: first Uji, second
  Nishio, third Kagoshima. Still from him: Safari and iPhone; a Japanese reader to check the characters and meanings; usucha photos.
- Preview of a build: `npm run build`, then `npx next start -p 3001`.

## Also shipped: pour film recut (2026-12-26, Joel approved)

- Cup held still, pouring hand out of frame, light sharpening. Files `pour-cup*`
  (a changed film always gets a new name: /video is cached for a day).
- Known: film alone on a wide screen still shows the resting hand (left) and a
  soft fingertip (top right). The hand was not erased: the bowl would float.

## Also shipped: member race fix (2026-12-27, Joel approved)

- Simultaneous member changes undid each other (it made Dependabot 3 and 4 fail CI).
  Fixed, see CLAUDE.md "Member changes". Then the four Dependabot updates were
  merged (Payload 3.97, Next 16.5.3, GitHub actions 7), no database change. When two
  touch package-lock.json: start from the Payload one, then `npm install --package-lock-only`.

## Also shipped: new photos and films (2026-12-28, Joel approved)

- Kettle film in "El espacio", mango film on the menu, the pair by the window large in
  the gallery (replaces `made-sparkling`), the red cup on the account page.
- Not used: two near-identical photos at the bar, two more by the window (repeats).
- Joel wants no Claude co-author: history on GitHub is clean; `.claude/settings.json` now
  turns the line off. Vercel (Hobby) BLOCKS deploys
  while the repo is private: the commit author joel4apostles is linked to Joel's OTHER Vercel
  account. Never relink it (breaks the other project). Made public again on 2026-12-28 to
  ship. Joel wants maisha SEPARATE from the
  CafeRadar Vercel team: do not move it. Joel stays on the FREE plan for now
  (2026-12-28). GitHub was linked to Maisha by mistake that evening and moved back to
  CafeRadar: never connect it in the Maisha account again. Vercel requires an authenticator
  app on the Maisha account by 2027-01-20. Later fix: Pro on the Maisha Matcha team, invite
  the login linked to joel4apostles as owner, then repo private, test push, live check. Until
  then the repo stays public or updates are blocked. Turnstile: he adds the keys
  on 2026-12-29, guided ONE step at a time.

## Next

Engineering:
- Safari and a real iPhone: hero swipes, pouring by hand, low-power mode without
  autoplay, keyboard over forms, passkeys (live only).
- /eventos is fully dynamic (cache, revalidate on change); sticky "Pedir" bar on
  phones once online ordering is on.
- Design NITs left on purpose: footer language switch alone, home repeats
  address/hours, historia sticky glyph ~90px low.

Joel, security (REMIND HIM FIRST):
- **Turnstile keys** (asked 2026-11-10): steps in auto-memory `turnstile-setup.md`.
- /admin/seguridad: a passkey on the Mac and the iPhone, and backup codes.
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
- Photos: dark latte black tea or hojicha;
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
