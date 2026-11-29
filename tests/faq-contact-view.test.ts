import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ContactForm, contactMessageFor, contactPayload } from "../src/features/contact/ContactForm";
import { FaqErrorView, FaqList, FaqLoadingView, faqMessageFor } from "../src/features/faq/FaqPage";
import { apiGet, apiPost } from "../src/shared/api/client";
import type { dto } from "../src/shared/contracts";

const eligible: dto.FaqDto = {
  id: "faq-1",
  question: "Who can join DIU SEC?",
  answer: "Any DIU Software Engineering student with a valid student ID.",
  order: 1,
};

const Lab: dto.FaqDto = {
  id: "faq-2",
  question: "Where is the SWE lab?",
  answer: "Lab 402, Building 4.",
  order: 2,
};

function formPayload(): FormData {
  const values = new FormData();
  values.set("name", "  Ayesha  ");
  values.set("email", " ayesha@diu.edu.bd ");
  values.set("message", "  How do I join the web wing?  ");
  values.set("website", "https://spam.example");
  return values;
}

describe("FAQ and contact views", () => {
  it("renders loading, empty and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(FaqLoadingView));
    const empty = renderToStaticMarkup(createElement(FaqList, { faqs: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading FAQs…");
    expect(empty).toContain("No FAQs have been published yet.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/faq");
    } catch (error) {
      message = faqMessageFor(error, "Could not load FAQs");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(FaqErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("renders every FAQ as an accessible disclosure in API order", () => {
    const html = renderToStaticMarkup(createElement(FaqList, { faqs: [Lab, eligible] }));

    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html.match(/<summary/g)).toHaveLength(2);
    expect(html).toContain(`>${Lab.question}</summary>`);
    expect(html).toContain(Lab.answer);
    expect(html).toContain(eligible.answer);
    expect(html.indexOf(Lab.question)).toBeLessThan(html.indexOf(eligible.question));
  });

  it("builds a contact payload with the empty honeypot field", () => {
    expect(contactPayload(formPayload())).toEqual({
      name: "Ayesha",
      email: "ayesha@diu.edu.bd",
      message: "How do I join the web wing?",
      website: "",
    });
  });

  it("disables the submit button while pending and shows the API error message", async () => {
    const form = renderToStaticMarkup(createElement(ContactForm));
    for (const name of ["name", "email", "message", "website"]) {
      expect(form).toContain(`name="${name}"`);
    }
    expect(form).toMatch(/<input[^>]*type="hidden"[^>]*name="website"[^>]*value=""/);
    expect(form).toContain("Send message");

    const busy = renderToStaticMarkup(createElement(ContactForm, { busy: true }));
    expect(busy).toMatch(/<button[^>]*disabled[^>]*>Sending…<\/button>/);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "VALIDATION", message: "Message is too short" } }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    let message = "";
    try {
      await apiPost("/api/contact", contactPayload(formPayload()));
    } catch (error) {
      message = contactMessageFor(error, "Could not send your message");
    } finally {
      vi.unstubAllGlobals();
    }
    expect(message).toBe("Message is too short");

    const failed = renderToStaticMarkup(createElement(ContactForm, { error: message }));
    expect(failed).toContain('role="alert"');
    expect(failed).toContain("Message is too short");
  });
});
