// Only reached if the app's service worker isn't running yet (normally it catches
// shares on the phone). We don't read the upload — the image is ignored — and send
// the person to the scan page with a hint.
export function POST() {
  return new Response(null, { status: 303, headers: { Location: "/money/scan?shared=missing" } });
}
