import { Link, useLocation } from "react-router-dom";

interface SidebarLink {
  to: string;
  label: string;
}

const SECTIONS: { label: string; to: string[] }[] = [
  { label: "Overview", to: ["/admin"] },
  { label: "People", to: ["/admin/members", "/admin/committee", "/admin/wings"] },
  {
    label: "Programmes",
    to: [
      "/admin/events",
      "/admin/certificates",
      "/admin/magazine",
      "/admin/projects",
      "/admin/hall-of-fame",
      "/admin/notices",
    ],
  },
  {
    label: "Content & access",
    to: ["/admin/resources", "/admin/sponsors", "/admin/gallery", "/admin/access", "/admin/audit"],
  },
];

/** Presentation only: API RBAC stays authoritative for hidden A-12 links. */
export function AdminSidebar({ links }: { links: readonly SidebarLink[] }) {
  const { pathname } = useLocation();
  const byPath = new Map(links.map((link) => [link.to, link]));
  const nav = (
    <nav aria-label="Admin navigation" className="space-y-4">
      {SECTIONS.map((section) => (
        <div key={section.label}>
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{section.label}</p>
          <ul className="mt-1 space-y-1">
            {section.to.flatMap((to) => {
              const link = byPath.get(to);
              if (!link) return [];
              const active = pathname === link.to;
              return [
                <li key={link.to}>
                  <Link
                    to={link.to}
                    aria-current={active ? "page" : undefined}
                    className={`relative block rounded-md px-3 py-2 text-sm transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {active && (
                      <span aria-hidden="true" className="absolute inset-y-1 left-0 w-1 rounded-full bg-primary" />
                    )}
                    {link.label}
                  </Link>
                </li>,
              ];
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <details className="border-b border-border bg-card p-3 lg:hidden">
        <summary className="cursor-pointer list-none rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Admin menu
        </summary>
        <div className="mt-2">{nav}</div>
      </details>
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card p-4 lg:block">
        <div className="dot-grid mb-6 rounded-xl border border-border bg-muted/40 p-4">
          <span className="inline-block bg-transparent dark:bg-white">
            <img src="/sec_logo.png" alt="DIU SEC" width={82} height={40} className="h-10 w-auto" />
          </span>
          <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-primary">Admin panel</p>
        </div>
        {nav}
      </aside>
    </>
  );
}
