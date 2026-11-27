import type { ComponentPropsWithoutRef } from "react";

export function WalletLink(props: ComponentPropsWithoutRef<"a">) {
  // Private pages need a fresh request after an account or consent change.
  return <a {...props} />;
}
