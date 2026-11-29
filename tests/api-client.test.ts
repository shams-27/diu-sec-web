import { afterEach, describe, expect, it, vi } from "vitest";
import { apiGet } from "../src/shared/api/client";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("apiGet", () => {
  it("calls the configured API URL with credentials included", async () => {
    vi.stubEnv("VITE_API_URL", "http://localhost:4000");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiGet<{ status: string }>("/api/health")).resolves.toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/health",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("throws when the API responds with a non-2xx status", async () => {
    vi.stubEnv("VITE_API_URL", "http://localhost:4000");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));

    await expect(apiGet("/api/health")).rejects.toThrow(/500/);
  });

  it("surfaces the API's JSON error message in the thrown ApiError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Invalid certificate ID" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      ),
    );

    await expect(apiGet("/api/verify?certId=nope")).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      message: "Invalid certificate ID",
    });
  });
});
