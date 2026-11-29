import { Link } from "react-router-dom";
import { SiteNavDrawer } from "./SiteNavDrawer";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-3 sm:px-10 lg:px-16">
        <div className="flex items-center gap-3">
          <SiteNavDrawer />
          <Link to="/" className="group flex items-center gap-2 font-heading text-2xl tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="rounded-sm bg-transparent dark:bg-white">
              <img src="/sec_logo.png" alt="DIU SEC" width={82} height={40} className="h-10 w-auto" />
            </span>
          </Link>
        </div>
        <Link
          to="/join"
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Join Now
        </Link>
      </div>
    </header>
  );
}
