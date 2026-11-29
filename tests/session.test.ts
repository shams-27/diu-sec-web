import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiPost } from "../src/shared/api/client";
import { useSession, type SessionState } from "../src/shared/auth/use-session";
import type { SessionUser } from "../src/shared/contracts";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function signedOutUser(): SessionUser {
  return { sub: "a@diu.edu.bd", email: "a@diu.edu.bd", name: null, id: null, role: null, wingId: null };
}

/** Render the hook once in a node-safe renderer and capture its return value. */
function captureSession(): { current: { state: SessionState; refresh: () => Promise<SessionState> } } {
  const ref: { current: { state: SessionState; refresh: () => Promise<SessionState> } } = {
    current: { state: { kind: "loading" }, refresh: () => Promise.resolve({ kind: "loading" }) },
  };
  function Probe() {
    ref.current = useSession();
    return null;
  }
  renderToString(createElement(Probe));
  return ref;
}

describe("useSession", () => {
  it("maps 401 from /api/auth/me to a ready null user", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Unauthorized", { status: 401 })));

    const result = captureSession();
    const state = await result.current.refresh();

    expect(state).toEqual({ kind: "ready", user: null });
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe("/api/auth/me");
  });

  it("refreshes role after sign-in", async () => {
    const signedOut = { user: signedOutUser() };
    const admin = { user: { ...signedOutUser(), id: "u1", role: "SUPER_ADMIN" } };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(signedOut), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(admin), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = captureSession();
    const before = await result.current.refresh();
    expect(before.kind).toBe("ready");
    expect(before.kind === "ready" && before.user?.role).toBeNull();

    // Sign-in happened outside the app (full-page Google redirect); refresh re-reads /api/auth/me.
    const after = await result.current.refresh();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/auth/me", expect.objectContaining({ credentials: "include" }));
    expect(after.kind).toBe("ready");
    expect(after.kind === "ready" && after.user?.role).toBe("SUPER_ADMIN");
  });
});

describe("apiPost", () => {
  it("exposes API error status and code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "VALIDATION", message: "Invalid input" } }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      ),
    );

    await expect(apiPost("/api/members", {})).rejects.toMatchObject({ status: 400, code: "VALIDATION" });
  });

  it("sends JSON with credentials and content type", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiPost("/api/auth/logout", {})).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: "{}",
        headers: expect.objectContaining({ "Content-Type": "application/json" }),
      }),
    );
  });
});
