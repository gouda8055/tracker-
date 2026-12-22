import Link from "next/link";
import { Contact, LegalPage } from "@/features/legal/legal-page";
import { OPERATOR_NAME } from "@/lib/access";

export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={`This explains what personal data the RG apps (studios.rajugouda.in) collect, why, and your rights under India's Digital Personal Data Protection Act, 2023. The apps are run by ${OPERATOR_NAME}, an individual, who decides how this data is used.`}
    >
      <section>
        <h2>1. What we collect</h2>
        <ul>
          <li>
            <strong>From Google sign-in:</strong> your name and Gmail address. We use them to identify
            you, review your access request and show who you are in the apps.
          </li>
          <li>
            <strong>Your access request:</strong> the reason you type (optional), the boxes you
            ticked and when.
          </li>
          <li>
            <strong>What you add:</strong> expenses, income, projects, events, contacts and notes,
            reminders, room messages and files you share in Rooms.
          </li>
          <li>
            <strong>Sign-in cookies:</strong> only to keep you signed in. No analytics, no ads, no
            tracking scripts.
          </li>
        </ul>
      </section>
      <section>
        <h2>2. What we don&apos;t collect</h2>
        <p>
          Business cards and payment screenshots are read on your own device. The images are never
          uploaded or stored; only the text you save is kept. Bank account numbers are never stored.
        </p>
      </section>
      <section>
        <h2>3. Why we use it</h2>
        <p>
          Only to run the apps for you, with your consent: to decide on access, show your data
          back to you, share room messages with the people in that room, and keep the service secure.
          We never sell your data or use it for advertising.
        </p>
      </section>
      <section>
        <h2>4. Who can see it</h2>
        <ul>
          <li>Tracker and Reminders data: only you.</li>
          <li>Rooms: everyone in the room sees its messages, files and members&apos; emails.</li>
          <li>The operator can see access requests (name, email, reason).</li>
          <li>
            Service providers that store and run the apps for us: Supabase (database, sign-in and
            file storage, servers in Tokyo, Japan) and Vercel (website hosting). Google handles
            the sign-in.
          </li>
          <li>Authorities, only when Indian law requires it.</li>
        </ul>
      </section>
      <section>
        <h2>5. How long we keep it</h2>
        <ul>
          <li>Room files: deleted 7 days after upload. Expired rooms are deleted with their messages.</li>
          <li>Everything else: until you delete it or ask us to delete your account.</li>
          <li>Declined access requests: deleted on request.</li>
        </ul>
      </section>
      <section>
        <h2>6. Your rights</h2>
        <p>You can:</p>
        <ul>
          <li>see and export your data (Tracker settings › Export and backup);</li>
          <li>correct it in the apps, or ask us to;</li>
          <li>delete your Tracker data (Tracker settings), or ask us to delete your whole account;</li>
          <li>withdraw your consent at any time. We will then remove your access and delete your data;</li>
          <li>name someone to act for you if you die or can&apos;t act yourself;</li>
          <li>complain to us (below), and then to the Data Protection Board of India.</li>
        </ul>
      </section>
      <section>
        <h2>7. Security and age</h2>
        <p>
          Data is sent over encrypted connections, and database rules make sure each account
          only reaches its own data. If a breach affects you, we will tell you. The apps are for
          people 18 or over only; we don&apos;t knowingly collect children&apos;s data.
        </p>
      </section>
      <section>
        <h2>8. Changes</h2>
        <p>
          We will update the date at the top when this policy changes, and ask for your consent
          again if the change is significant. See also the{" "}
          <Link href="/terms" className="font-semibold underline">Terms of use</Link>.
        </p>
      </section>
      <section>
        <h2>9. Contact and grievances</h2>
        <Contact />
      </section>
    </LegalPage>
  );
}
