// Web-safe contracts re-exported from @diu-sec/contracts; no backend runtime code is imported.
export type * from "@diu-sec/contracts";
import type { dto, Role } from "@diu-sec/contracts";

/** A-02 projection from GET /api/admin/members; createdAt arrives as JSON text. */
export interface MemberAdminDto extends dto.MemberPublicDto {
  email: string;
  batch: string | null;
  phone: string | null;
  createdAt: string;
}

export type MemberReviewDecision = "APPROVE" | "REJECT" | "REVOKE" | "REISSUE";

/** Session payload from GET /api/auth/me; `role`/`wingId` are null without an assigned role. */
export interface SessionUser {
  /** Stable subject; lowercase email. */
  sub: string;
  email: string;
  name: string | null;
  /** Prisma `User.id`; null when no User row exists. */
  id: string | null;
  role: Role | null;
  wingId: string | null;
}
