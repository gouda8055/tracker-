import type { MetadataRoute } from "next";

// Tells phones how to install the app on the home screen.
// (The Android "share a screenshot to Tracker" option is added in step 9.)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Business Activity Tracker",
    short_name: "Tracker",
    description: "Track project money, events and business contacts.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F2EA",
    theme_color: "#F7F2EA",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
