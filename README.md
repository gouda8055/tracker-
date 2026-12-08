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

## Where things live

| Folder | What it holds |
| --- | --- |
| `src/app/(app)/` | One folder per page (money, events, contacts, …) |
| `src/components/shell/` | Sidebar, bottom bar and the "+" menu |
| `src/components/ui/` | Basic building blocks (buttons, sheets) from shadcn/ui |
| `src/lib/format.ts` | How money (₹1,25,000) and dates (08 Dec 2026) are shown |
| `public/sw.js` | Service worker: install-as-app + offline page |
