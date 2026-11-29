import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import {
  LookupForm,
  certificateMessageFor,
  submitLookup,
  VerifyErrorView,
  VerifyLoadingView,
} from "../src/features/certificates/VerifyPage";
import { VerifyNotFoundView, VerifyView } from "../src/features/certificates/VerifyDetailPage";
import {
  AdminCertificatesErrorView,
  AdminCertificatesLoadingView,
  AdminCertificatesView,
  AdminIssueForm,
  canIssueCertificate,
  canRevokeCertificate,
  issueCertificates,
  issuePayload,
  recipientError,
  revokeCertificate,
} from "../src/features/certificates/AdminCertificatesPage";
import { apiGet, ApiError } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";

const CERT_ID = "DIU-SEC-CERT-ABC123";
const lookupSource = readFileSync("src/features/certificates/VerifyPage.tsx", "utf8");
const detailSource = readFileSync("src/features/certificates/VerifyDetailPage.tsx", "utf8");
const render = (node: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, node));

const certificate: dto.CertificateAdminDto = {
  id: "cert-row-1",
  certId: CERT_ID,
  recipientName: "Ada Lovelace",
  recipientEmail: "ada@diu.edu.bd",
  type: "PARTICIPANT",
  eventId: "event-1",
  eventTitle: "DIU Hackathon 2026",
  status: "VALID",
  pdfUrl: "/uploads/cert.pdf",
  issuedAt: "2026-11-20T10:00:00.000Z",
  revokedAt: null,
  revokeReason: null,
};

const event: dto.EventDto = {
  id: "event-1",
  type: "HACKATHON",
  slug: "hackathon-2026",
  title: "DIU Hackathon 2026",
  description: "Build something great with your team.",
  syllabus: null,
  startsAt: "2026-12-10T09:00:00.000Z",
  endsAt: null,
  capacity: 20,
  seatsTaken: 8,
  status: "PUBLISHED",
  wingId: "wing-1",
  wingName: "Competitive Programming",
};

const wingLead: SessionUser = {
  sub: "lead@diu.edu.bd",
  email: "lead@diu.edu.bd",
  name: "Wing Lead",
  id: "user-1",
  role: "WING_LEAD",
  wingId: "wing-1",
};

const secretary: SessionUser = {
  sub: "secretary@diu.edu.bd",
  email: "secretary@diu.edu.bd",
  name: "General Secretary",
  id: "user-2",
  role: "GENERAL_SECRETARY",
  wingId: null,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("certificate views", () => {
  it("rejects a malformed lookup ID client-side without a request or navigation", () => {
    const fetchSpy = vi.fn();
    const navigate = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    expect(submitLookup("not-a-certificate", navigate)).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();

    const form = renderToStaticMarkup(
      createElement(LookupForm, { error: "That ID does not match the DIU SEC certificate format.", value: "bad-id" }),
    );
    expect(form).toContain('name="certId"');
    expect(form).toContain('role="alert"');
    expect(form).toContain("That ID does not match the DIU SEC certificate format.");
    expect(form).toContain("DIU-SEC-CERT-A1B2C3");
    expect(form).toContain("rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8");
    expect(form).toContain('action="/verify"');
    expect(form).toContain("Verify certificate");
    expect(lookupSource).toContain('eyebrow="Trust, verified"');
    expect(lookupSource).toContain('title="Check a certificate"');
    expect(lookupSource).toContain("at least four letters or digits");

    expect(submitLookup(CERT_ID.toLowerCase(), navigate)).toBe(true);
    expect(navigate).toHaveBeenCalledWith(`/verify/${CERT_ID}`);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("renders the reference VALID, REVOKED and NOT_FOUND pages", () => {
    const certificate = {
      certId: CERT_ID,
      recipientName: "Ada Lovelace",
      type: "PARTICIPANT" as const,
      eventTitle: "DIU Hackathon 2026",
      issuedAt: "2026-11-20T10:00:00.000Z",
      pdfUrl: "/api/certificates/DIU-SEC-CERT-ABC123/pdf",
      revokedAt: null,
      revokeReason: null,
    };
    const valid: dto.VerifyDto = { status: "VALID", certificate };
    const html = render(createElement(VerifyView, { result: valid }));

    expect(html).toContain("Verification result");
    expect(detailSource).toContain('eyebrow="Verification result"');
    expect(html).toContain("This certificate is valid");
    expect(html).toContain("Issued by the Software Engineering Club, Daffodil International University.");
    expect(html).toContain("Certificate details");
    expect(html).toContain("The certificate has not been revoked.");
    expect(html).toContain("Recipient");
    expect(html).toContain("Certificate ID");
    expect(html).toContain("20 November 2026");
    expect(html).toContain("PARTICIPANT");
    expect(html).toContain("DIU Hackathon 2026");
    expect(html).toContain(`href="/api/certificates/${CERT_ID}/pdf"`);
    expect(html).toContain("Download PDF ↗");
    expect(html).toContain("← Verify another certificate");

    const revoked = render(
      createElement(VerifyView, {
        result: {
          status: "REVOKED",
          certificate: {
            ...certificate,
            revokedAt: "2026-11-21T10:00:00.000Z",
            revokeReason: "Duplicate credential",
          },
        },
      }),
    );
    expect(revoked).toContain("This certificate is revoked");
    expect(revoked).toContain("Revoked on 21 Nov 2026 — Duplicate credential.");
    expect(revoked).not.toContain("Download PDF ↗");

    const notFound = render(createElement(VerifyView, { result: { status: "NOT_FOUND" }, rawId: CERT_ID }));
    expect(notFound).toContain("Certificate not found");
    expect(notFound).toContain(`No DIU SEC certificate matches “${CERT_ID}”`);
    expect(notFound).toContain("Try another ID");
    expect(notFound).not.toContain("Download PDF ↗");
  });

  it("renders the reference not-found state for a malformed certificate ID", () => {
    const malformed = "bad-id";
    const html = render(createElement(VerifyNotFoundView, { rawId: malformed }));

    expect(html).toContain("Verification result");
    expect(html).toContain("Certificate not found");
    expect(html).toContain(`No DIU SEC certificate matches “${malformed}”. Check the ID and try again.`);
    expect(html).toContain("Try another ID");
    expect(html).toContain("Issued certificates appear here as soon as an officer publishes them.");
    expect(detailSource).toContain('kind: "not-found"');
    expect(detailSource.split('to="/verify"').length - 1).toBe(2);
    expect(detailSource).not.toContain('href="/verify"');
  });

  it("renders verify loading and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(VerifyLoadingView));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading certificate…");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/verify?certId=nope");
    } catch (error) {
      message = certificateMessageFor(error, "Could not verify the certificate");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(
      createElement(VerifyErrorView, { message, onRetry: vi.fn() }),
    );
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
    expect(certificateMessageFor(new ApiError(400, "HTTP_ERROR", "Invalid certificate ID"), "fallback")).toBe(
      "Invalid certificate ID",
    );
  });

  it("posts the exact issue body and reports recipient errors", async () => {
    const form = new FormData();
    form.set("eventId", event.id);
    form.set("type", "PARTICIPANT");
    form.set("recipients", "Ada Lovelace, ada@diu.edu.bd\nGrace Hopper, grace@diu.edu.bd");
    const payload = issuePayload(form);
    expect(payload).toEqual({
      eventId: event.id,
      type: "PARTICIPANT",
      recipients: "Ada Lovelace, ada@diu.edu.bd\nGrace Hopper, grace@diu.edu.bd",
    });

    const formWithoutEvent = new FormData();
    formWithoutEvent.set("eventId", "");
    formWithoutEvent.set("type", "EXECUTIVE");
    formWithoutEvent.set("recipients", "Ada Lovelace, ada@diu.edu.bd");
    expect(issuePayload(formWithoutEvent)).toEqual({
      type: "EXECUTIVE",
      recipients: "Ada Lovelace, ada@diu.edu.bd",
    });

    let sentUrl = "";
    let sentBody: unknown = null;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        sentUrl = url;
        sentBody = JSON.parse(String(init?.body));
        return Promise.resolve(jsonResponse({ certificates: [certificate] }));
      }),
    );
    const created = await issueCertificates(payload);
    vi.unstubAllGlobals();
    expect(sentUrl).toContain("/api/admin/certificates/issue");
    expect(sentBody).toEqual(payload);
    expect(created).toEqual([certificate]);

    expect(recipientError("Ada Lovelace, ada@diu.edu.bd")).toBeNull();
    expect(recipientError("Ada Lovelace, ada@diu.edu.bd\n吴, wu@diu.edu.bd")).toContain("line 2");

    const formHtml = renderToStaticMarkup(
      createElement(AdminIssueForm, { events: [event], user: secretary }),
    );
    for (const name of ["eventId", "type", "recipients"]) {
      expect(formHtml).toContain(`name="${name}"`);
    }
    expect(formHtml).not.toContain('role="alert"');
  });

  it("posts a revoke reason, refreshes status and gates issue/revoke presentation", async () => {
    let sentUrl = "";
    let sentBody: unknown = null;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        sentUrl = url;
        sentBody = JSON.parse(String(init?.body));
        return Promise.resolve(jsonResponse({ ...certificate, status: "REVOKED" }));
      }),
    );
    const revoked = await revokeCertificate(CERT_ID, "Duplicate credential");
    vi.unstubAllGlobals();
    expect(sentUrl).toContain(`/api/admin/certificates/${CERT_ID}/revoke`);
    expect(sentBody).toEqual({ reason: "Duplicate credential" });
    expect(revoked.status).toBe("REVOKED");

    expect(canIssueCertificate(wingLead, event)).toBe(true);
    expect(canIssueCertificate(wingLead, { ...event, wingId: "wing-2" })).toBe(false);
    expect(canIssueCertificate(wingLead, null)).toBe(false);
    expect(canIssueCertificate(secretary, null)).toBe(true);
    expect(canIssueCertificate(null, event)).toBe(false);

    const eventless = { ...certificate, id: "cert-row-2", certId: "DIU-SEC-CERT-XYZ789", eventId: null, eventTitle: null };
    expect(canRevokeCertificate(wingLead, eventless)).toBe(false);
    expect(canRevokeCertificate(wingLead, certificate)).toBe(true);
    expect(canRevokeCertificate(secretary, eventless)).toBe(true);
    expect(canRevokeCertificate(null, certificate)).toBe(false);

    const html = renderToStaticMarkup(
      createElement(AdminCertificatesView, { certificates: [certificate, eventless], user: wingLead }),
    );
    expect(html).toContain(`href="/verify/${CERT_ID}"`);
    expect(html).toContain(`aria-label="Reason for revoking ${CERT_ID}"`);
    expect(html.split("Reason for revoking").length - 1).toBe(1);
    expect(html).toContain('name="reason"');
  });

  it("renders admin loading, empty and error states", () => {
    const loading = renderToStaticMarkup(createElement(AdminCertificatesLoadingView));
    const empty = renderToStaticMarkup(createElement(AdminCertificatesView, { certificates: [], user: secretary }));
    const error = renderToStaticMarkup(
      createElement(AdminCertificatesErrorView, { message: "Forbidden", onRetry: vi.fn() }),
    );
    expect(loading).toContain('aria-busy="true"');
    expect(empty).toContain("No certificates in your scope yet. Issue the first one above.");
    expect(error).toContain("Forbidden");
    expect(error).toContain("Retry");
  });

  it("uses the reference A-06 heading, issuance form and certificate table", () => {
    const adminSource = readFileSync("src/features/certificates/AdminCertificatesPage.tsx", "utf8");
    for (const text of [
      "Certification engine",
      "Issue unique, verifiable certificates in bulk and revoke them instantly.",
      "One recipient per line:",
      ">Certificate</th>",
      ">Issued</th>",
      "PDF ↗",
      'certificate.pdfUrl.startsWith("/api/certificates/")',
      'aria-label={`Reason for revoking ${certificate.certId}`}',
      "No certificates in your scope yet. Issue the first one above.",
    ]) {
      expect(adminSource).toContain(text);
    }

    const form = renderToStaticMarkup(createElement(AdminIssueForm, { events: [event], user: secretary }));
    expect(form).toContain(">Type<select");
    expect(form).toContain(">Participant</option>");
    expect(form).toContain(">Event<select");
    expect(form).toContain(">Recipients<textarea");

    const html = renderToStaticMarkup(
      createElement(AdminCertificatesView, { certificates: [certificate], user: secretary }),
    );
    for (const column of ["Certificate", "Recipient", "Type", "Event", "Issued", "Status", "Actions"]) {
      expect(html).toContain(`>${column}</th>`);
    }
    expect(html).toContain(">20/11/2026</td>");
    expect(html).toContain("PDF ↗");
    expect(html).toContain(`aria-label="Reason for revoking ${CERT_ID}"`);

    const onDemand = {
      ...certificate,
      id: "cert-row-2",
      certId: "DIU-SEC-CERT-ONDEMAND",
      status: "REVOKED" as const,
      pdfUrl: "/api/certificates/DIU-SEC-CERT-ONDEMAND/pdf",
    };
    const stored = {
      ...certificate,
      id: "cert-row-3",
      certId: "DIU-SEC-CERT-STORED",
      status: "REVOKED" as const,
      pdfUrl: "/uploads/revoked.pdf",
    };
    const revokedRows = renderToStaticMarkup(
      createElement(AdminCertificatesView, { certificates: [onDemand, stored], user: secretary }),
    );
    expect(revokedRows).toContain('href="/uploads/revoked.pdf"');
    expect(revokedRows).not.toContain('href="/api/certificates/DIU-SEC-CERT-ONDEMAND/pdf"');
  });
});
