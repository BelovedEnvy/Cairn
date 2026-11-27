import Link from "next/link";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/ui/page-title";

export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="wallet-space wallet-narrow">
      <Link className="wallet-back cairn-wordmark" href="/">Cairn</Link>
      <section className="wallet-panel wallet-flow">
        <PageTitle>{title}</PageTitle>
        {children}
      </section>
    </main>
  );
}
