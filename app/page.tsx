import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { WalletLink } from "@/components/wallet/wallet-link";
import { icon } from "@/lib/design/icon";

const paths = [
  {
    id: "prices", href: "/prices",
    label: "Check a medicine or procedure price",
    description: "Compare pharmacy listings and published procedure rates in India.",
  },
  {
    id: "records", href: "/wallet",
    label: "Open your records",
    description: "Sign in to add, view, or share your private health records.",
  },
  {
    id: "review", href: "/clinical-demo",
    label: "See a clinical review demo",
    description: "See flagged differences between fictional records and read the source notes.",
  },
] as const;

export default function Home() {
  return (
    <main className="home-entry">
      <div className="home-entry__content">
        <header className="home-entry__intro">
          <p className="cairn-wordmark">Cairn</p>
          <div className="home-entry__statement">
            <h1>Your records. Published prices.</h1>
            <p>Keep your own health records, compare health prices in India, and try a fictional review that shows where a clinician’s judgment is needed.</p>
          </div>
        </header>

        <nav className="home-entry__paths" aria-labelledby="home-paths-heading">
          <h2 className="trail-start" id="home-paths-heading">What Cairn does</h2>
          <ul className="home-entry__grid" role="list" data-stagger>
            {paths.map(({ id, href, label, description }) => {
              const PathLink = href === "/wallet" ? WalletLink : Link;
              return (
                <li key={id}>
                  <PathLink href={href} className="home-entry__card" aria-labelledby={`${id}-label`} aria-describedby={`${id}-description`}>
                    {id === "prices" && <ArrowRight {...icon} className="home-entry__arrow" aria-hidden="true" />}
                    <span className="home-entry__label" id={`${id}-label`}>{label}</span>
                    <span className="home-entry__description" id={`${id}-description`}>{description}</span>
                  </PathLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <footer className="home-entry__note">
          <p>Cairn surfaces information and flags. A qualified clinician always confirms clinical decisions.</p>
          <Link className="home-entry__demo cairn-link" href="/triage">Try the triage demo</Link>
        </footer>
      </div>
    </main>
  );
}
