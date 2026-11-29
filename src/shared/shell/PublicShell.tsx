import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AuthButtons } from "../../features/auth/AuthButtons";

const navLinkClass =
  "font-mono text-sm font-semibold uppercase tracking-wide text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="public-brutal min-h-screen bg-background text-foreground">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-6 py-4">
          <Link to="/" aria-label="DIU SEC home">
            <img src="/sec_logo.png" alt="DIU SEC" width={40} height={40} />
          </Link>
          <span className="font-heading text-2xl tracking-wide">Software Engineering Club</span>
          <nav aria-label="Public" className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link to="/committee" className={navLinkClass}>
              Committee
            </Link>
            <Link to="/wings" className={navLinkClass}>
              Wings
            </Link>
            <Link to="/events" className={navLinkClass}>
              Events
            </Link>
            <Link to="/verify" className={navLinkClass}>
              Verify
            </Link>
            <Link to="/join" className={navLinkClass}>
              Join
            </Link>
            <Link to="/magazine" className={navLinkClass}>
              Magazine
            </Link>
            <Link to="/projects" className={navLinkClass}>
              Projects
            </Link>
            <Link to="/hall-of-fame" className={navLinkClass}>
              Hall of fame
            </Link>
            <Link to="/notices" className={navLinkClass}>
              Notices
            </Link>
            <Link to="/resources" className={navLinkClass}>
              Resources
            </Link>
            <Link to="/partners" className={navLinkClass}>
              Partners
            </Link>
            <Link to="/gallery" className={navLinkClass}>
              Gallery
            </Link>
            <Link to="/faq" className={navLinkClass}>
              FAQ
            </Link>
            <Link to="/contact" className={navLinkClass}>
              Contact
            </Link>
            <AuthButtons />
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-6 py-10">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-6">
          <img src="/sec_logo.png" alt="DIU SEC" width={32} height={32} />
          <span className="pill">Daffodil International University</span>
        </div>
      </footer>
    </div>
  );
}
