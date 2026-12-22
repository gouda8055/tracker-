// Tracker service worker.
// Keeps it simple on purpose:
// - pages always come fresh from the internet
// - if you are offline, a friendly "You're offline" page is shown instead
// - your data is NEVER cached here (it lives in the database)
// - Android "Share → Tracker": shared screenshots are held for a moment in this
//   phone's browser storage, then the scan page reads them and deletes them at once.
//   They never leave the phone.

const CACHE = "tracker-v1";
const OFFLINE_URL = "/offline.html";
const SHARE_INBOX = "share-inbox";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"]))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== SHARE_INBOX).map((k) => caches.delete(k))))
      // Keep "navigation preload" OFF (also on phones where it was switched on, 22 Dec 2026):
      // the home page crashed in iPhone Safari after it was added
      .then(() => self.registration.navigationPreload?.disable())
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(receiveShare(event.request));
    return;
  }
  // Only page loads get the offline fallback; everything else goes straight to the network.
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(OFFLINE_URL))
  );
});

async function receiveShare(request) {
  try {
    const form = await request.formData();
    const files = form.getAll("images").filter((f) => f && typeof f !== "string");
    const inbox = await caches.open(SHARE_INBOX);
    for (const key of await inbox.keys()) await inbox.delete(key); // clear leftovers
    let i = 0;
    for (const file of files) {
      await inbox.put(`/share-inbox/${Date.now()}-${i++}`, new Response(file, { headers: { "content-type": file.type } }));
    }
  } catch {
    // fall through to the scan page; it will say nothing was received
  }
  return Response.redirect("/money/scan?shared=1", 303);
}
