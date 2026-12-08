import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ContactsPage } from "@/features/contacts/contacts-page";

export const metadata = { title: "Contacts" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ContactsPage />
    </Suspense>
  );
}
