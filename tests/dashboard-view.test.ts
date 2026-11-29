import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardCards } from "../src/features/dashboard/DashboardPage";
import { WingDistributionChart } from "../src/features/dashboard/WingDistributionChart";

describe("dashboard view", () => {
  it("renders an empty chart state when there are no wings", () => {
    const html = renderToStaticMarkup(createElement(WingDistributionChart, { entries: [] }));

    expect(html).toContain("No wing data available");
    expect(html).not.toContain('role="img"');
  });

  it("formats card labels from the API DTO", () => {
    const cards = [
      { label: "Active members", value: 12 },
      { label: "Pending applications", value: 3 },
      { label: "Event registrations", value: 8 },
      { label: "Issued certificates", value: 5 },
    ];
    const html = renderToStaticMarkup(createElement(DashboardCards, { cards }));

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

  it("scales chart bars to the largest wing and labels each bar", () => {
    const html = renderToStaticMarkup(
      createElement(WingDistributionChart, {
        entries: [
          { name: "Competitive Programming", members: 4 },
          { name: "UI/UX", members: 2 },
        ],
      }),
    );

    expect(html).toContain('aria-label="Competitive Programming: 4 members"');
    expect(html).toContain('aria-label="UI/UX: 2 members"');
    expect(html).toContain("width:100%");
    expect(html).toContain("width:50%");
  });
});
