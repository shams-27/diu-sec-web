import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardCards, dashboardSubtitle } from "../src/features/dashboard/DashboardPage";
import { WingDistributionChart } from "../src/features/dashboard/WingDistributionChart";

function dashboardSource(name: string): string {
  return readFileSync(new URL(`../src/features/dashboard/${name}`, import.meta.url), "utf8");
}

describe("dashboard view", () => {
  it("renders the reference empty chart state", () => {
    const html = renderToStaticMarkup(createElement(WingDistributionChart, { data: [] }));

    expect(html).toContain("No wings to chart yet.");
    expect(html).not.toContain('role="img"');
  });

  it("renders exact card labels and counts with reference classes", () => {
    const cards = [
      { label: "Active members", value: 12 },
      { label: "Pending applications", value: 3 },
      { label: "Event registrations", value: 8 },
      { label: "Issued certificates", value: 5 },
    ];
    const html = renderToStaticMarkup(createElement(DashboardCards, { cards }));

    expect(html).toContain("grid gap-4 sm:grid-cols-2 xl:grid-cols-4");
    expect(html).toContain("rise-in card-lift border-t-2 border-t-primary/70");
    expect(html).toContain("animation-delay:0ms");
    expect(html).toContain("animation-delay:180ms");
    expect(html).toContain("text-xs font-semibold uppercase tracking-widest text-muted-foreground");
    expect(html).toContain('<p class="stat-value text-primary">12</p>');
    expect(html).toContain("Active members");
    expect(html).toContain("Pending applications");
    expect(html).toContain("Event registrations");
    expect(html).toContain("Issued certificates");
    expect(html).toContain(">12<");
    expect(html).toContain(">3<");
    expect(html).toContain(">8<");
    expect(html).toContain(">5<");
    expect(html.indexOf("Active members")).toBeLessThan(html.indexOf("Pending applications"));
    expect(html.indexOf("Pending applications")).toBeLessThan(html.indexOf("Event registrations"));
    expect(html.indexOf("Event registrations")).toBeLessThan(html.indexOf("Issued certificates"));
  });

  it("uses a role-aware dashboard subtitle", () => {
    expect(dashboardSubtitle("WING_LEAD")).toBe("Your wing at a glance.");
    expect(dashboardSubtitle("SUPER_ADMIN")).toBe("The club at a glance.");
    expect(dashboardSubtitle(null)).toBe("The club at a glance.");
  });

  it("ports the reference dashboard banner and analytics section", () => {
    const source = dashboardSource("DashboardPage.tsx");

    expect(source).toContain("admin-banner rise-in rounded-2xl border border-border p-6 sm:p-8");
    expect(source).toContain('<span className="pill">A-01 · Overview</span>');
    expect(source).toContain("font-heading text-5xl leading-none tracking-wide sm:text-6xl");
    expect(source).toContain('aria-labelledby="distribution-heading"');
    expect(source).toContain("hero-surface rise-in card-lift rounded-2xl border border-border p-5 sm:p-6");
    expect(source).toContain("Wing-wise member distribution");
    expect(source).toContain("Approved members by preferred wing.");
    expect(source).toContain("<WingDistributionChart data={state.data.chart} />");
  });

  it("reproduces the reference Recharts props and accessible summary", () => {
    const source = dashboardSource("WingDistributionChart.tsx");
    const html = renderToStaticMarkup(
      createElement(WingDistributionChart, {
        data: [
          { name: "Competitive Programming", members: 4 },
          { name: "UI/UX", members: 2 },
        ],
      }),
    );

    expect(source).toContain('import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"');
    expect(source).toContain('className="h-72 w-full"');
    expect(source).toContain('<ResponsiveContainer width="100%" height="100%">');
    expect(source).toContain('layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}');
    expect(source).toContain('<CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />');
    expect(source).toContain('<XAxis type="number" allowDecimals={false} stroke="var(--muted-foreground)" />');
    expect(source).toContain('<YAxis type="category" dataKey="name" width={180} stroke="var(--muted-foreground)" />');
    expect(source).toContain('<Bar dataKey="members" fill="var(--chart-1)" radius={[0, 6, 6, 0]} />');
    expect(html).toContain("Active members by wing: Competitive Programming: 4; UI/UX: 2.");
  });
});
