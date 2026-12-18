import type { ReactNode } from "react";
import Link from "next/link";
import { RgLogo } from "@/components/shell/rg-logo";
import { CONTACT_EMAIL, OPERATOR_NAME, TERMS_UPDATED } from "@/lib/access";

/** Simple reading layout for the Terms and Privacy pages (open to everyone, no sign-in). */
export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 md:py-16">
      <nav className="flex items-center justify-between text-sm">
        <Link href="/login" aria-label="RG home" className="inline-flex min-h-11 items-center"><RgLogo className="h-7 w-auto" /></Link>
        <span className="flex gap-4">
          <Link href="/terms" className="inline-flex min-h-11 items-center text-muted-foreground hover:text-ink">Terms</Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center text-muted-foreground hover:text-ink">Privacy</Link>
        </span>
      </nav>
      <h1 className="mt-8 text-4xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated {TERMS_UPDATED}</p>
      <p className="mt-6 text-lg">{intro}</p>
      <div className="legal mt-8 grid gap-8 leading-relaxed [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:grid [&_ul]:gap-1">
        {children}
      </div>
    </main>
  );
}

/** Who to contact. The email comes from NEXT_PUBLIC_CONTACT_EMAIL (set in Vercel). */
export function Contact() {
  return (
    <p>
      {OPERATOR_NAME} (the person who runs this site) is the Grievance Officer.{" "}
      {CONTACT_EMAIL ? (
        <>
          Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
            {CONTACT_EMAIL}
          </a>
          .
        </>
      ) : (
        <>A contact email will be added here shortly.</>
      )}{" "}
      We acknowledge complaints within 24 hours and aim to resolve them within 15 days.
    </p>
  );
}
