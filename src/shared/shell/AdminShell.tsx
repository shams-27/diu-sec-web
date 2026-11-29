import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { canReadAccess } from "../../features/access/AdminAccessPage";
import { canReadAudit } from "../../features/access/AdminAuditPage";
import { SignOutButton } from "../../features/auth/AuthButtons";
import { useSession } from "../auth/use-session";
import type { SessionUser } from "../contracts";
import { AdminSidebar } from "./AdminSidebar";

export interface AdminNavLink {
  to: string;
  label: string;
}

const BASE_NAV: AdminNavLink[] = [
  { to: "/admin", label: "A-01 Dashboard" },
  { to: "/admin/members", label: "A-02 Members" },
  { to: "/admin/committee", label: "A-03 Committee" },
  { to: "/admin/wings", label: "A-04 Wings" },
  { to: "/admin/events", label: "A-05 Events" },
  { to: "/admin/certificates", label: "A-06 Certificates" },
  { to: "/admin/magazine", label: "A-07 Magazine" },
  { to: "/admin/projects", label: "A-08 Projects" },
  { to: "/admin/hall-of-fame", label: "A-09 Hall of Fame" },
  { to: "/admin/notices", label: "A-10 Notices" },
  { to: "/admin/resources", label: "A-11 Resources" },
  { to: "/admin/sponsors", label: "A-11 Sponsors" },
  { to: "/admin/gallery", label: "A-11 Gallery" },
];

/** Presentation only: A-12 reads are re-checked by the API on every request. */
export function adminNavFor(user: SessionUser | null): AdminNavLink[] {
  return [
    ...BASE_NAV,
    ...(canReadAccess(user) ? [{ to: "/admin/access", label: "A-12 Access" }] : []),
    ...(canReadAudit(user) ? [{ to: "/admin/audit", label: "A-12 Audit" }] : []),
  ];
}

/** Admin shell reusing the reference sidebar/banner layout and public tokens. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { state: session } = useSession();
  const user = session.kind === "ready" ? session.user : null;
  const links = adminNavFor(user);
  const role = user?.role;

  return (
    <div className="admin-surface public-brutal flex min-h-screen flex-col lg:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <AdminSidebar links={links} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="admin-banner flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="shrink-0 bg-transparent dark:bg-white">
              <img src="/sec_logo.png" alt="DIU SEC" width={82} height={40} className="h-10 w-auto" />
            </span>
            <div>
              <p className="font-heading text-xl leading-none tracking-wide">Administration</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                DIU SEC control room
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {role ? <span className="pill">{role.replaceAll("_", " ")}</span> : null}
            <Link
              to="/"
              className="rounded-md text-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              View site
            </Link>
            <SignOutButton />
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
