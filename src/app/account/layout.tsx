import type { ReactNode } from "react";

/**
 * Account segment layout. Protection is enforced client-side by `AccountGuard`
 * (mock session in localStorage) — replace with a server-side session check when the
 * auth backend lands.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
