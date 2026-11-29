import type { ReactNode } from "react";
import { RouteTransition } from "./RouteTransition";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="public-brutal pattern-surface flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-10 sm:px-10 lg:px-16">
        <RouteTransition>
          {children}
        </RouteTransition>
      </main>
      <SiteFooter />
    </div>
  );
}
