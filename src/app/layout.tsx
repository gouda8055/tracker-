import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight, Outfit } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegister } from "@/components/shell/service-worker-register";
import "./globals.css";

// Apps: Outfit for everything
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
// Sign-in page: Inter + Inter Tight
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Big headings
const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["600", "700", "800"] });

// Runs before the page shows. Only the sign-in page has its own look (dark unless this
// device chose light); every app uses the periwinkle look. See theme-scope.tsx.
const THEME_SCRIPT = `try{if(location.pathname==="/login"){var c=document.documentElement.classList;c.add("signin");if(localStorage.getItem("rg-theme")!=="light")c.add("dark")}}catch(e){}`;

export const metadata: Metadata = {
  title: { default: "RG", template: "%s · RG" },
  description: "Your apps: Tracker, Rooms, Reminders and Settings.",
  applicationName: "Tracker",
  appleWebApp: { capable: true, title: "Tracker", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#E9ECF4" },
    { media: "(prefers-color-scheme: light)", color: "#E9ECF4" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${outfit.variable} ${inter.variable} ${interTight.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
