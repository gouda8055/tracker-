import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ContactDetail } from "@/features/contacts/contact-detail";

export const metadata = { title: "Contact" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ContactDetail />
    </Suspense>
  );
}
