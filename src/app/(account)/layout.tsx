import { AccountShell } from "@/features/account/account-shell";

/** The Settings app's frame (its own menu + the app switcher). */
export default function AccountLayout({ children }: LayoutProps<"/">) {
  return <AccountShell>{children}</AccountShell>;
}
