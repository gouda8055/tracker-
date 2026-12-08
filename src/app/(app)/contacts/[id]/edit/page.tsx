import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ContactEditor } from "@/features/contacts/contact-editor";

export const metadata = { title: "Edit contact" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ContactEditor edit />
    </Suspense>
  );
}
