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
] as const;

export default async function Home({ searchParams }: PageProps<"/">) {
  const { status } = await searchParams;
  return (
    <main className="home-entry">
      <div className="home-entry__content">
        <header className="home-entry__intro">
          <p className="cairn-wordmark">Cairn</p>
          <div className="home-entry__statement">
            <h1>Your records. Published prices.</h1>
            <p>Keep your health records private and look up published health prices in India.</p>
            {status === "account-deleted" && <p role="status">Wallet account deleted.</p>}
          </div>
        </header>

        <nav className="home-entry__paths" aria-labelledby="home-paths-heading">
          <h2 className="trail-start" id="home-paths-heading">What Cairn does</h2>
          <ul className="home-entry__grid" role="list" data-stagger>
            {paths.map(({ id, href, label, description }) => {
              const PathLink = href === "/wallet" ? WalletLink : Link;
              return (
                <li key={id}>
                  <PathLink href={href} className="home-entry__card">
                    {id === "prices" && <ArrowRight {...icon} className="home-entry__arrow" aria-hidden="true" />}
                    <span className="home-entry__label">{label}</span>
                    <span className="home-entry__description">{description}</span>
                  </PathLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <footer className="home-entry__note">
          <p>Fictional clinical demos</p>
          <Link className="home-entry__demo cairn-link" href="/clinical-demo">Review sample records</Link>
          <Link className="home-entry__demo cairn-link" href="/triage">Try the triage demo</Link>
        </footer>
      </div>
    </main>
  );
}
