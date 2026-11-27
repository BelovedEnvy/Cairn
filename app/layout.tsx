import type { Metadata } from "next";
import type { ReactNode } from "react";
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
      <body>{children}</body>
    </html>
  );
}
