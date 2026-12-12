import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { RentPage } from "@/features/reminders/rent-page";

export const metadata = { title: "Rent" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RentPage />
    </Suspense>
  );
}
