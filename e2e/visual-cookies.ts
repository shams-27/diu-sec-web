import { authSecret, SESSION_COOKIE, signSessionCookie } from "./helpers";

export const REFERENCE_SESSION_COOKIE = "authjs.session-token";

/** The SPA session must be signed with the same secret as the API; CI supplies it explicitly. */
export function spaAdminCookie(): string {
  const email = process.env.ADMIN_EMAIL?.trim() || "admin@diu.edu.bd";
  return signSessionCookie({ email, name: "DIU SEC President", role: "SUPER_ADMIN" }, authSecret());
}

/** Baseline capture needs a real Auth.js cookie printed by the reference repo. */
export function referenceAdminCookie(): string {
  const value = process.env.REFERENCE_ADMIN_COOKIE?.trim();
  if (!value) throw new Error("REFERENCE_ADMIN_COOKIE is required for reference visual baselines");
  return value;
}

export function apiUrl(): string {
  return process.env.VITE_API_URL?.trim() || "http://localhost:4000";
}

export { SESSION_COOKIE };
