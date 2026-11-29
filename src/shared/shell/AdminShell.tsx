import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { canReadAccess } from "../../features/access/AdminAccessPage";
import { canReadAudit } from "../../features/access/AdminAuditPage";
import { SignOutButton } from "../../features/auth/AuthButtons";
import { useSession } from "../auth/use-session";
import type { SessionUser } from "../contracts";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide ${isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`;

const BASE_NAV = [
  { to: "/admin", label: "Dashboard" },
  { to: "/admin/members", label: "Members" },
  { to: "/admin/committee", label: "Committee" },
  { to: "/admin/wings", label: "Wings" },
  { to: "/admin/events", label: "Events" },
  { to: "/admin/certificates", label: "Certificates" },
  { to: "/admin/magazine", label: "Magazine" },
  { to: "/admin/projects", label: "Projects" },
  { to: "/admin/hall-of-fame", label: "Hall of fame" },
  { to: "/admin/notices", label: "Notices" },
  { to: "/admin/resources", label: "Resources" },
  { to: "/admin/sponsors", label: "Sponsors" },
  { to: "/admin/gallery", label: "Gallery" },
];

/** Presentation only: A-12 reads are re-checked by the API on every request. */
export function adminNavFor(user: SessionUser | null) {
  return [
    ...BASE_NAV,
    ...(canReadAccess(user) ? [{ to: "/admin/access", label: "Access" }] : []),
    ...(canReadAudit(user) ? [{ to: "/admin/audit", label: "Audit" }] : []),
  ];
}

/** Admin shell reusing the public blue/brutalist tokens; role-aware nav + sign out. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { state: session } = useSession();
  const links = adminNavFor(session.kind === "ready" ? session.user : null);
  return (
    <div className="admin-surface public-brutal min-h-screen bg-background text-foreground">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className="border-b-2 border-foreground bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-4 px-6 py-4 sm:px-10">
          <Link to="/admin" className="flex items-center gap-3" aria-label="DIU SEC admin">
            <img src="/sec_logo.png" alt="DIU SEC" width={40} height={40} />
            <span className="font-heading text-2xl tracking-wide">DIU SEC Admin</span>
          </Link>
          <nav aria-label="Admin" className="ml-auto flex flex-wrap items-center gap-2">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === "/admin"} className={navClass}>
                {link.label}
              </NavLink>
            ))}
            <SignOutButton />
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-6 py-10 sm:px-10">{children}</main>
    </div>
  );
}
