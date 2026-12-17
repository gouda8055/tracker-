import { RoomsShell } from "@/features/rooms/rooms-shell";

/** The Rooms app's frame (its own menu + the app switcher). */
export default function RoomsLayout({ children }: LayoutProps<"/">) {
  return <RoomsShell>{children}</RoomsShell>;
}
