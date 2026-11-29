import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, ApiError } from "../api/client";
import type { SessionUser } from "../contracts";

export type SessionState =
  | { kind: "loading" }
  | { kind: "ready"; user: SessionUser | null }
  | { kind: "error"; message: string };

/** GET /api/auth/me; 401 means signed out, not an error. */
async function loadSession(): Promise<SessionUser | null> {
  try {
    const data = await apiRequest<{ user: SessionUser | null }>("/api/auth/me");
    return data.user ?? null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/**
 * Tiny session hook (no external store): `refresh()` refetches `/api/auth/me`,
 * treats 401 as `{ user: null }`, and ignores updates after unmount.
 */
export function useSession(): { state: SessionState; refresh: () => Promise<SessionState> } {
  const [state, setState] = useState<SessionState>({ kind: "loading" });
  const mounted = useRef(true);

  const refresh = useCallback(async (): Promise<SessionState> => {
    let next: SessionState;
    try {
      next = { kind: "ready", user: await loadSession() };
    } catch (error) {
      next = { kind: "error", message: error instanceof Error ? error.message : "Unknown error" };
    }
    if (mounted.current) setState(next);
    return next;
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  return { state, refresh };
}
