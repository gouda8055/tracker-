# Business Activity Tracker — project rules

A mobile-friendly suite of apps (Tracker, Rooms, Reminders, Settings). Tracker tracks project
expenses and income, events attended, and business cards/contacts collected, with free on-device scanning of
business cards and payment screenshots (PhonePe mainly; GPay, Paytm, bank SMS and others).

The owner is not a programmer. Explain every step in plain language, keep code simple,
and STOP after each build step: say how to test it and wait for "next".

## Stack (everything must stay free; no paid APIs)
- Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui
- Supabase free tier: Postgres, Auth: new accounts ONLY via Google (DB trigger only_google_signups refuses
  email/phone sign-ups); then an optional password (set-password page / Settings) allows
  Gmail + password sign-in. Anyone with a Google account can join, Row Level Security. Each account only ever sees its own data.
- Tesseract.js (English) for OCR inside the browser, in a web worker
- Recharts, react-hook-form + Zod, Papa Parse (CSV), ExcelJS (.xlsx)
- PWA: manifest + service worker + Android Web Share Target for images
- Hosting: Vercel Hobby. Keep-alive: GitHub Actions scheduled job.

## Hard rules
- NEVER upload or store images (cards, receipts, screenshots). OCR runs in the browser,
  the image is discarded after the review form opens; only extracted text is saved.
  Do not create any Supabase Storage bucket.
- Rooms exception (owner's decision, 17 Dec 2026): the Rooms section (/rooms,
  src/features/rooms/, tables rm_rooms / rm_members / rm_messages) is the ONLY part that
  shares data between accounts and stores files. Files live only in the private "rm-files"
  storage bucket, readable/uploadable only by room members (RLS). Card, receipt and payment
  images from scanning are still NEVER stored. Rooms tables don't follow the tracker table
  shape (no is_sample/updated_at) and are not part of export, backup or delete-all. Expired
  rooms (and their files) are removed by the rm-cleanup Edge Function every 10 minutes
  (supabase/functions/rm-cleanup, migration 20261217000005_rooms.sql). Shared files are
  always deleted 7 days after upload, even in rooms that never expire; the message stays,
  marked "file removed" (file_deleted_at, migration 20261217000006). Email invites (rm_invites) and
  per-person Rooms settings (rm_user_settings) are in migration 20261218000007.
- Invite-only (owner's decision, 18 Dec 2026): anyone can sign in with Google, but only accounts
  approved in public.app_access (status 'approved') can use the apps. Every table has a RESTRICTIVE
  "Approved accounts only" policy (public.app_is_approved()), rm-files storage too, and the Rooms
  SECURITY DEFINER functions check it (migration 20261218000008). New tables need the same policy.
  Unapproved users only see /request-access (tick boxes: terms+privacy, 18+, use of Google name/email),
  /terms and /privacy (src/proxy.ts, cookie rg_access caches approval 10 min). Admins (is_admin) approve
  in Settings › Access requests (/account/access). Contact email: NEXT_PUBLIC_CONTACT_EMAIL env var.
  Bump TERMS_VERSION in src/lib/access.ts when Terms/Privacy change.
- NEVER store bank account numbers (at most last 4 digits, in notes).
- Every table: id, user_id, created_at, updated_at, is_sample + RLS (user_id = auth.uid()).
- Security: links between records must stay within one owner (owner_check triggers);
  user_id can't change; anon has no table access. User text in `.or()` filters goes through
  src/lib/safe.ts (filterValue + escapeLike); links from data through safeHttpUrl; CSV through
  spreadsheetSafe. Strict CSP in next.config.ts — add new outside hosts there only if truly needed.
- Schema changes only via SQL migrations in supabase/migrations/.
- Secrets only in .env.local and Vercel env vars; never commit them.
- Money in INR, numeric(12,2), displayed with Intl.NumberFormat('en-IN') and the rupee
  sign (e.g. ₹1,25,000). Dates DD MMM YYYY, timezone Asia/Kolkata.
- Sample data: clearly fictional names, labelled "Sample", removable in Settings.
- No analytics or third-party tracking scripts.
- Never put real images or real personal data in the repo; tests use made-up text.

## App suite (owner's decision, 18 Dec 2026)
- studios.rajugouda.in (since 22 Dec 2026; tracker.rajugouda.in only forwards to it) is a SUITE of separate apps. "/" is the launcher (src/features/launcher). Each app
  opens its own UI with its own menu; menus NEVER list other apps. You switch from the app's own
  icon (AppIconSwitch in src/components/shell/app-switcher.tsx): tap it and the app roller (a scrolling
  row of pills, All apps + every app, current one black) rolls out; owner's decision 22 Dec 2026,
  replaces the grid button. It is the only way between apps.
- Apps are listed once in src/lib/apps.ts (launcher, app roller and Settings › Apps read it). To add an app:
  add it there, give it a route group src/app/(<app>)/ with a layout that renders AppShell
  (src/components/shell/app-shell.tsx) with that app's own menu config.
- Apps today: Tracker (src/app/(app)/, dashboard at /dashboard; Money, Events, Contacts, Projects, Tags,
  Tracker settings at /settings), Rooms (src/app/(rooms)/rooms: My rooms, Shared files, Invites,
  Rooms settings), Reminders (src/app/(reminders)/reminders: Overview, Rent, Bills, EMIs & loans,
  Follow-ups, Renewals, Tax dates), Settings (src/app/(account)/account: Profile, Sign-in & security, Apps).

## Design: RG periwinkle (replaces "dark suite" for the apps, 22 Dec 2026)
- Apps (launcher + every app): light only, no theme switch. Page #E9ECF4, white cards (rounded 28px,
  no border), periwinkle hero cards (bg-peri #9FB9F7), black pill buttons (bg-espresso #121212, often
  CAPS labels), accent cards bg-pink #EAA6F6 / bg-orange #F39B3A, chips bg-chip. Active menu items
  text-peri-ink + a dot. App tiles are round: Tracker black, Rooms pink, Reminders orange, Settings white.
- Font: Outfit everywhere in the apps (font-sans / font-heading point to --body-font / --heading-font).
- Sign-in (/login) keeps the earlier dark look + light/dark switch: <SignInTheme/> (theme-scope.tsx) and a
  script in layout.tsx put "signin" (+ "dark") on <html> only there; Inter + Inter Tight there.
- Desktop frame: floating white rail (the app's icon = switcher, the app's menu as icon + label,
  avatar); the roller opens beside the icon. Phone: top bar (app icon + name = switcher; the roller
  opens under it) + white bottom bar with icon + label, active = blue + dot. Tracker's phone bar: Dashboard, Money, +, Events, More (Contacts in More).
- Launcher: header (logo, Hello Boss, search, avatar), periwinkle hero with the brain video
  (/media/hero.mp4) and OPEN TRACKER / OPEN ROOMS, then 4 coloured app cards.
- Accessibility: labels on every field, 44px tap targets, WCAG AA contrast, keyboard
  navigation, colour never the only signal (add icon + word). Icon-only buttons need aria-label + title.
- Helpful empty states on every list; toast confirmations (with Undo for deletes).
- Design canvas (reference): https://claude.ai/artifact/2qGMvYmM82Lia5p49kfC8F

## Data model (Postgres)
- projects: name, client_org, budget_inr, status (Planned/Active/On hold/Done), notes
- categories: name, colour (seed: Travel, Food, Event tickets, Software, Printing,
  Office, Other)
- expenses: amount_inr, date, category_id, vendor, payment_method (UPI/Cash/Card/Bank
  transfer/Company card), notes, project_id, event_id (optional), gst_amount, gstin,
  reimbursement_status (Not claimable/Claimed/Reimbursed), upi_ref, txn_id,
  source (manual/payment_scan/import)
- incomes: amount_inr, date, from_name, project_id, method, upi_ref, txn_id, notes, source
- events: name, start_date, end_date, location, organizer, cost_inr, purpose, notes,
  project_id, attended (yes/no/unknown), reminder_at (optional)
- event_outcomes: event_id, type (outcome/idea/next_step), text, done
- contacts: full_name, company, role, phones (text[]), email, website, address, gstin,
  notes, met_at_event_id, follow_up_status (New/To follow up/Waiting/Done/Not relevant),
  next_follow_up_date, next_step, source (manual/card_scan)
- interactions: contact_id, date, channel (call/WhatsApp/email/meeting/event), summary,
  next_step
- tags, entity_tags (tag_id, entity_type, entity_id)
- activity_log: entity_type, entity_id, action, summary
- settings: budget_warn_pct (80), backup_reminder_days (14), last_backup_at
- Unique (user_id, txn_id) and (user_id, upi_ref) on expenses and incomes.

## Build plan (stop after each step and wait for "next")
Status: all 12 steps are built. The owner said "finish all", so steps 2–12 were done in one go.
From now on, stop after each change again and say how to test it.
1. Setup: app shell, design tokens, fonts, nav, quick-add sheet, placeholder pages, PWA.
2. Database + login (Supabase, migrations, RLS, magic link, seed categories).
3. Projects, expenses, income (budget bar, filters, totals, activity log).
4. Events (upcoming/attended, calendar, outcomes, people met).
5. Contacts + follow-ups (queue: Overdue / Today / This week).
6. Dashboard.
7. Global search (Postgres full-text) + tags everywhere.
8. Business card scan (src/lib/ocr/parseCard.ts + unit tests with made-up text).
9. Payment screenshot scan, bulk + Android share target (src/lib/ocr/parsePayment.ts + tests).
10. CSV/Excel export, import, JSON backup/restore, sample data, delete-all.
11. GitHub Actions keep-alive + Vercel deploy guide.
12. Final review against this file.

## Code conventions
- Keep components small and readable; prefer plain functions over clever abstractions.
- Money/date formatting only through src/lib/format.ts.
- Colours only through the Tailwind theme tokens in src/app/globals.css — no ad-hoc hex
  values in components (never text-white on espresso: use text-on-espresso). Tokens: paper, card, line (border), ink, muted-foreground (muted
  text), cream, cream-deep, espresso, on-espresso, hero, hero-deep, hero-text, terracotta (caramel), sage, amber, brick (fills/bars/icons) and terracotta-ink, sage-ink,
  amber-ink (darker versions for TEXT, needed for AA contrast on paper/card; brick is
  dark enough for text as is). shadcn names (primary, muted, destructive…) map onto these.
- Buttons and tappable things are at least 44px (h-11 / size-11 / min-h-11).
- Pages with the app frame live under src/app/(app)/; pages without it (login) go
  outside that folder.
- This is Next.js 16 with cacheComponents on: read node_modules/next/dist/docs/ before
  using unfamiliar APIs (see AGENTS.md). Routes stay mounted but hidden after navigation,
  so close sheets/dialogs on link click.
- shadcn/ui here uses Base UI (@base-ui/react), not Radix; add components with
  `npx shadcn@latest add <name>`.
- Service worker only caches the offline page and icon — never user data. Shared screenshots
  (Android share target) sit briefly in the "share-inbox" cache; /money/scan reads and deletes them.
- OCR engine files are copied to public/tesseract by `npm install` (scripts/copy-tesseract.mjs);
  they are gitignored. Never load OCR files from a CDN.
- Tests: `npm test` (vitest). Parsers live in src/lib/ocr/ and src/features/settings/import-parse.ts.
- useData(load, deps): deps must be plain values (strings/numbers), they are compared as text.
  A third value (`cacheAs`) keeps a list page's last data in memory so it reopens instantly; use it on
  lists and read-only pages, NEVER on forms (they would start from old values).
- Speed: the database is far away (Tokyo), so each trip costs more than the query. Ask for things
  together (Promise.all), never one after another. Who is signed in: currentUser() (no trip), not auth.getUser().
- New RLS policies: write (select public.app_is_approved()) and (select auth.uid()), with the select.
- iPhone Safari: no service worker navigation preload, and keep HeroVideo a plain <video src> (the home page
  crashed on an iPhone on 23 Dec 2026 after both were changed; exact cause not proven). Test big changes to "/" there.
- Files in public/media are kept on devices for 30 days: give a changed file a new name.
