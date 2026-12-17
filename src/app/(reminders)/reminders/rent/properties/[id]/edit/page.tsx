import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { PropertyEditor } from "@/features/reminders/property-editor";

export const metadata = { title: "Edit property" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PropertyEditor edit />
    </Suspense>
  );
}
