import { createHmac } from "node:crypto";
import type { Role } from "../src/shared/contracts";

export const SESSION_COOKIE = "diu_sec_session";
const SESSION_MAX_AGE_SECONDS = 604800;

export interface SessionCookieUser {
  email: string;
  name?: string | null;
  sub?: string;
  id?: string | null;
  role?: Role | null;
  wingId?: string | null;
}

/** Test sessions must use the same secret as the API; CI supplies it explicitly. */
export function authSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) throw new Error("AUTH_SECRET is required to sign a test session cookie");
  return secret;
}

/** Mirrors `signSession` in the API's `src/shared/session.ts` byte for byte. */
export function signSessionCookie(user: SessionCookieUser, secret: string): string {
  const email = user.email.trim().toLowerCase();
  const iat = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.sub ?? email,
    email,
    name: user.name ?? null,
    id: user.id ?? null,
    role: user.role ?? null,
    wingId: user.wingId ?? null,
    iat,
    exp: iat + SESSION_MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}
