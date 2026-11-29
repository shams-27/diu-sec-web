import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  AccessList,
  AdminAccessPage,
  accessMessageFor,
  accessPayload,
  accessSaveRequest,
  canReadAccess,
  canWriteAccess,
} from "../src/features/access/AdminAccessPage";
import {
  AdminAuditPage,
  AuditList,
  auditMessageFor,
  canReadAudit,
} from "../src/features/access/AdminAuditPage";
import { ApiError } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";
import { adminNavFor } from "../src/shared/shell/AdminShell";

const BASE_NAV = [
  "/admin",
  "/admin/members",
  "/admin/committee",
  "/admin/wings",
  "/admin/events",
  "/admin/certificates",
  "/admin/magazine",
  "/admin/projects",
  "/admin/hall-of-fame",
  "/admin/notices",
  "/admin/resources",
  "/admin/sponsors",
  "/admin/gallery",
];

function sessionUser(role: SessionUser["role"]): SessionUser {
  return {
    sub: "admin@diu.edu.bd",
    email: "admin@diu.edu.bd",
    name: "Admin",
    id: "user-1",
    role,
    wingId: null,
  };
}

const accessRow: dto.AccessUserDto = {
  id: "user-2",
  email: "lead@diu.edu.bd",
  name: "Wing Lead",
  role: "WING_LEAD",
  wingId: "wing-1",
  wingName: "Web & Mobile Development",
};

const auditRow: dto.AuditLogDto = {
  id: "audit-1",
  actorId: "user-1",
  actorEmail: "admin@diu.edu.bd",
  action: "UPDATE",
  entity: "User",
  entityId: "user-2",
  before: { role: null },
  after: { role: "WING_LEAD" },
  ip: null,
  createdAt: "2026-11-28T10:00:00.000Z",
};

describe("A-12 access views", () => {
  it("gates access reads/writes to SUPER_ADMIN and audit reads to admin roles", () => {
    expect(canReadAccess(sessionUser("SUPER_ADMIN"))).toBe(true);
    expect(canWriteAccess(sessionUser("SUPER_ADMIN"))).toBe(true);
    for (const role of ["GENERAL_SECRETARY", "WING_LEAD", "PUBLICATION_EDITOR", null] as const) {
      expect(canReadAccess(sessionUser(role))).toBe(false);
      expect(canWriteAccess(sessionUser(role))).toBe(false);
    }

    expect(canReadAudit(sessionUser("SUPER_ADMIN"))).toBe(true);
    expect(canReadAudit(sessionUser("GENERAL_SECRETARY"))).toBe(true);
    for (const role of ["WING_LEAD", "PUBLICATION_EDITOR", null] as const) {
      expect(canReadAudit(sessionUser(role))).toBe(false);
    }
  });

  it("turns form values into a PATCH payload with explicit empty role and wing", () => {
    const form = new FormData();
    form.set("userId", "user-2");
    form.set("role", "WING_LEAD");
    form.set("wingId", "wing-1");
    expect(accessPayload(form)).toEqual({ userId: "user-2", role: "WING_LEAD", wingId: "wing-1" });

    form.set("role", "");
    form.set("wingId", "");
    const cleared = accessPayload(form);
    expect(cleared).toEqual({ userId: "user-2", role: null, wingId: "" });

    const request = accessSaveRequest({ userId: "user/2", role: "WING_LEAD", wingId: "wing-1" });
    expect(request.path).toBe("/api/admin/access/user%2F2");
    expect(JSON.parse(request.body)).toEqual({ role: "WING_LEAD", wingId: "wing-1" });
  });

  it("renders access rows, editable controls and an empty state", () => {
    const html = renderToStaticMarkup(createElement(AccessList, { users: [accessRow] }));
    expect(html).toContain(accessRow.email);
    expect(html).toContain("WING_LEAD");
    expect(html).toContain("Web &amp; Mobile Development");
    expect(html).not.toContain('name="role"');
    expect(renderToStaticMarkup(createElement(AccessList, { users: [] }))).toContain("No users found");

    const editable = renderToStaticMarkup(
      createElement(AccessList, {
        users: [accessRow],
        wings: [{ id: "wing-1", slug: "web-mobile", name: "Web & Mobile Development" }],
        canWrite: true,
        onSave: vi.fn(),
      }),
    );
    expect(editable).toContain('name="role"');
    expect(editable).toContain('name="wingId"');
    expect(editable).toContain('value="wing-1"');
  });

  it("labels the unchanged-wing option accurately when the role can be cleared", () => {
    const html = renderToStaticMarkup(
      createElement(AccessList, {
        users: [accessRow],
        wings: [{ id: "wing-1", slug: "web-mobile", name: "Web & Mobile Development" }],
        canWrite: true,
        onSave: vi.fn(),
      }),
    );
    expect(html).toContain("Keep current wing (cleared with No role)");
    expect(html).not.toContain(">Keep current wing</option>");
  });

  it("keeps the wide access and audit tables keyboard-scrollable", () => {
    for (const html of [
      renderToStaticMarkup(createElement(AccessList, { users: [accessRow] })),
      renderToStaticMarkup(createElement(AuditList, { rows: [auditRow] })),
    ]) {
      expect(html).toContain('role="region"');
      expect(html).toContain('tabindex="0"');
      expect(html).toContain("scroll horizontally");
    }
  });

  it("renders audit rows and an empty state without mutation controls", () => {
    const html = renderToStaticMarkup(createElement(AuditList, { rows: [auditRow] }));
    expect(html).toContain("UPDATE");
    expect(html).toContain("User");
    expect(html).toContain(auditRow.actorEmail ?? "");
    expect(html).toContain(auditRow.createdAt);
    expect(html).not.toContain("<button");
    expect(renderToStaticMarkup(createElement(AuditList, { rows: [] }))).toContain("No audit entries");
  });

  it("uses API messages and falls back for generic errors", () => {
    const apiError = new ApiError(403, "FORBIDDEN", "Role not allowed");
    expect(accessMessageFor(apiError, "access fallback")).toBe("Role not allowed");
    expect(auditMessageFor(apiError, "audit fallback")).toBe("Role not allowed");
    expect(accessMessageFor(new Error("boom"), "access fallback")).toBe("access fallback");
    expect(auditMessageFor(new Error("boom"), "audit fallback")).toBe("audit fallback");
  });

  it("adds Access and Audit nav links only for allowed roles", () => {
    const paths = (user: SessionUser | null) => adminNavFor(user).map((item) => item.to);
    expect(paths(sessionUser("SUPER_ADMIN"))).toEqual([...BASE_NAV, "/admin/access", "/admin/audit"]);
    expect(paths(sessionUser("GENERAL_SECRETARY"))).toEqual([...BASE_NAV, "/admin/audit"]);
    expect(paths(sessionUser("WING_LEAD"))).toEqual(BASE_NAV);
    expect(paths(sessionUser("PUBLICATION_EDITOR"))).toEqual(BASE_NAV);
    expect(paths(null)).toEqual(BASE_NAV);
  });

  it("renders visible headings for the two admin routes", () => {
    expect(renderToStaticMarkup(createElement(AdminAccessPage))).toContain("Access");
    expect(renderToStaticMarkup(createElement(AdminAuditPage))).toContain("Audit");
  });
});
