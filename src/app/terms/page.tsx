import Link from "next/link";
import { Contact, LegalPage } from "@/features/legal/legal-page";
import { OPERATOR_NAME } from "@/lib/access";

export const metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro={`These terms cover your use of the RG apps (Tracker, Rooms, Reminders and Settings) at tracker.rajugouda.in, run by ${OPERATOR_NAME}, an individual in India. By requesting access or using the apps you agree to them.`}
    >
      <section>
        <h2>1. Early access</h2>
        <p>
          The apps are not open to everyone yet. You can sign in with Google and request access;
          we decide whether to approve each request, and we may remove access at any time. The apps
          are still being built, so features may change or stop.
        </p>
      </section>
      <section>
        <h2>2. Who can use the apps</h2>
        <ul>
          <li>You must be 18 years old or over.</li>
          <li>You need your own Google account. Keep it and any password you set secure.</li>
          <li>One person per account. Don&apos;t share your sign-in.</li>
        </ul>
      </section>
      <section>
        <h2>3. Your content</h2>
        <p>
          Everything you add (expenses, contacts, reminders, messages and files) stays yours. You
          give us permission only to store and show it so the apps work. Tracker and Reminders data
          is visible only to you. In Rooms, messages and files are visible to everyone in that room.
        </p>
      </section>
      <section>
        <h2>4. Fair use</h2>
        <p>You agree not to use the apps to:</p>
        <ul>
          <li>share anything illegal, harmful, obscene, defamatory or that infringes someone&apos;s rights;</li>
          <li>share someone else&apos;s personal data without their permission;</li>
          <li>upload malware, or try to break into, overload or copy the service;</li>
          <li>pretend to be someone else, or send spam.</li>
        </ul>
        <p>
          We may remove content or accounts that break these rules, and we will act on valid
          notices under Indian law.
        </p>
      </section>
      <section>
        <h2>5. Rooms and shared files</h2>
        <p>
          Shared files are deleted automatically 7 days after upload, and rooms with an expiry are
          deleted with their files when they expire. Keep your own copies of anything important.
        </p>
      </section>
      <section>
        <h2>6. No guarantees</h2>
        <p>
          The apps are free and provided &quot;as is&quot;. Scanned text, totals and reminders can
          be wrong, so check anything important yourself. The apps aren&apos;t tax, legal or financial
          advice. As far as the law allows, we aren&apos;t liable for losses from using them, including
          lost data. Export or back up your data from Tracker settings regularly.
        </p>
      </section>
      <section>
        <h2>7. Leaving</h2>
        <p>
          You can stop using the apps at any time. You can delete your Tracker data from Tracker
          settings, or ask us to delete your account (see Contact).
        </p>
      </section>
      <section>
        <h2>8. Changes and law</h2>
        <p>
          We may update these terms and will show the new date at the top. Using the apps after a
          change means you accept it. These terms are governed by the laws of India. See also our{" "}
          <Link href="/privacy" className="font-semibold underline">Privacy policy</Link>.
        </p>
      </section>
      <section>
        <h2>9. Contact</h2>
        <Contact />
      </section>
    </LegalPage>
  );
}
