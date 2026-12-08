import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "@fontsource-variable/geist";
import "@fontsource-variable/jetbrains-mono";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Cairn",
  description: "A private health record wallet and public healthcare price comparison for India.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="wallet-space">
          <nav aria-label="Site policies" className="wallet-actions">
            <Link className="cairn-link" href="/privacy">Privacy</Link>
            <Link className="cairn-link" href="/terms">Terms and refunds</Link>
            <Link className="cairn-link" href="/cookies">Cookies</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
