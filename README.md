# Business Activity Tracker

A personal, mobile-friendly web app to track project expenses and income, events,
and business contacts. Rules for how it is built are in [CLAUDE.md](CLAUDE.md).

## Run it on your computer

You need **Node.js** (version 20 or newer). Download the "LTS" version from
https://nodejs.org and install it like any other program.

1. Download this project (on GitHub: green **Code** button → **Download ZIP**, then unzip it),
   or with Git: `git clone https://github.com/gouda8055/tracker-.git`
2. Open a terminal in the project folder
   (Windows: open the folder, click the address bar, type `cmd`, press Enter;
   Mac: right-click the folder → **New Terminal at Folder**).
3. Install the building blocks (only needed once, and again after big updates):

   ```bash
   npm install
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000 in your browser. To stop the app, press `Ctrl + C` in the terminal.

### Try it as a phone app (optional)

The "installable app" and offline page only switch on in the finished build:

```bash
npm run build
```

```bash
npm start
```

Then open http://localhost:3000 again.

## Put it online (Vercel + Supabase), step by step

Everything below is free. Do it once.

### 1. Supabase (the database) — already created

The project is called **tracker**. Its tables and security rules are in
`supabase/migrations/` and have already been applied.

1. Open https://supabase.com/dashboard → project **tracker**.
2. **Project Settings → API Keys**: copy the **Project URL** and the **publishable** key
   (starts with `sb_publishable_`). Never use the *secret* key in this app.

### 2. Vercel (the website)

1. https://vercel.com → **Add New… → Project** → import the GitHub repo `gouda8055/tracker-`.
2. Before clicking Deploy, open **Environment Variables** and add both:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | your publishable key |

3. Click **Deploy**. When it finishes, copy your site address (like `https://tracker-xyz.vercel.app`).
   If you add the variables after deploying, use **Deployments → ⋯ → Redeploy**.

### 3. Tell Supabase where your site is (so confirmation emails link back correctly)

Supabase → **Authentication → URL Configuration**:

- **Site URL**: your Vercel address.
- **Redirect URLs**: add `https://YOUR-SITE.vercel.app/**` and `http://localhost:3000/**`.

Sign-in is **email + password**. Anyone can create an account from the login page; every
account only ever sees its own data.

Recommended in **Authentication → Sign In / Providers → Email**:
- **Minimum password length**: 8 (the app also asks for 8).
- **Confirm email**: ON = new accounts must click a link in an email before signing in
  (stops people signing up with someone else's email). OFF = they can use the app straight away.

**Optional: “Continue with Google”** (free)
1. Google Cloud Console (console.cloud.google.com) → create a project → **APIs & Services →
   OAuth consent screen**: External, app name “Tracker”, your email. Publish it (In production).
2. **Credentials → Create credentials → OAuth client ID** → Web application.
   - Authorized JavaScript origins: `https://YOUR-SITE.vercel.app`
   - Authorized redirect URIs: `https://YOUR-PROJECT.supabase.co/auth/v1/callback`
3. Copy the Client ID and Client secret into Supabase → **Authentication → Sign In / Providers →
   Google** → turn it on → Save. The secret goes only into Supabase, never into this repo.

### 4. Create your account

Open your site → **Create an account** → email + password (twice). Then sign in.
Keep **“Allow new users to sign up”** turned ON in Supabase, otherwise “Create an account” stops working.

### 5. Keep the free database awake

Supabase pauses free projects after about a week of no use. A small GitHub job
(`.github/workflows/keep-alive.yml`) reads one row every 3 days to prevent that.

1. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**.
2. Add `SUPABASE_URL` (Project URL) and `SUPABASE_PUBLISHABLE_KEY` (publishable key).
3. **Actions** tab → **Keep Supabase awake** → **Run workflow** to test it. A green tick = working.

### 6. Install on your phone

Open the site in Chrome on Android → menu **⋮ → Add to Home screen / Install app**.
After that, in PhonePe open a payment → **Share** → choose **Tracker** to scan the screenshot.

## Tests

```bash
npm test
```

Runs the checks for the card reader, payment screenshot reader and spreadsheet import
(all with made-up text).

## Where things live

| Folder | What it holds |
| --- | --- |
| `src/app/(app)/` | One folder per page (money, events, contacts, …) |
| `src/components/shell/` | Sidebar, bottom bar and the "+" menu |
| `src/components/ui/` | Basic building blocks (buttons, sheets) from shadcn/ui |
| `src/lib/format.ts` | How money (₹1,25,000) and dates (08 Dec 2026) are shown |
| `public/sw.js` | Service worker: install-as-app, offline page, Android share |
| `src/lib/ocr/` | On-phone text reading: card and payment-screenshot parsers (+ tests) |
| `src/features/` | The screens: money, projects, events, contacts, scan, search, settings |
| `supabase/migrations/` | Database tables and security rules |
| `scripts/copy-tesseract.mjs` | Copies the text-reading engine into `public/tesseract` on install |
