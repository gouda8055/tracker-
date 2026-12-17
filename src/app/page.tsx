import { Launcher } from "@/features/launcher/launcher";

export const metadata = { title: { absolute: "RG · Apps" } };

/** The front door: every app in the suite. */
export default function Page() {
  return <Launcher />;
}
