import { useCallback, useEffect, useRef } from "react";
import type { dto } from "../../shared/contracts";

/** Card detail DTO plus the signed token returned only by the application POST. */
export type MemberCardData = dto.MemberCardDto & { memberId?: string; cardToken?: string };

const WIDTH = 1000;
const HEIGHT = 600;
const TEXT_WIDTH = WIDTH - 112;

/** Keeps long values inside the exported image instead of clipping them. */
export function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let fitted = text;
  while (fitted.length > 0 && ctx.measureText(`${fitted}…`).width > maxWidth) fitted = fitted.slice(0, -1);
  return `${fitted}…`;
}

export function MemberIdCard({ member }: { member: MemberCardData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const watermark =
    member.status === "APPROVED" ? "ACTIVE" : member.status === "PENDING" ? "PENDING APPROVAL" : "INVALID";
  const pdfUrl = `/api/members/${encodeURIComponent(member.memberId ?? member.id)}/card.pdf?token=${encodeURIComponent(member.cardToken ?? "")}`;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
    const primary = token("--primary", "#1e3a5f");
    const onPrimary = token("--primary-foreground", "#ffffff");
    const foreground = token("--foreground", "#0f172a");
    const muted = token("--muted-foreground", "#475569");
    const card = token("--card", "#ffffff");
    const border = token("--border", "#cbd5e1");
    const headingFont = token("--font-bebas", '"Bebas Neue", sans-serif');
    const bodyFont = token("--font-source-sans", '"Source Sans 3", sans-serif');

    const scale = window.devicePixelRatio || 1;
    canvas.width = WIDTH * scale;
    canvas.height = HEIGHT * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = card;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, WIDTH, 130);
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, WIDTH - 8, HEIGHT - 8);

    ctx.fillStyle = onPrimary;
    ctx.font = `64px ${headingFont}`;
    ctx.fillText("DIU SEC", 56, 88);
    ctx.font = `26px ${bodyFont}`;
    ctx.fillText("DIGITAL MEMBER ID", 300, 84);

    ctx.fillStyle = foreground;
    ctx.font = `bold 52px ${bodyFont}`;
    ctx.fillText(fitText(ctx, member.name, TEXT_WIDTH), 56, 220);
    ctx.fillStyle = muted;
    ctx.font = `32px ${bodyFont}`;
    ctx.fillText(fitText(ctx, member.studentId, TEXT_WIDTH), 56, 276);
    ctx.fillText(fitText(ctx, member.email, TEXT_WIDTH), 56, 322);
    ctx.font = `26px ${bodyFont}`;
    ctx.fillText(
      fitText(ctx, [member.batch && `Batch ${member.batch}`, member.wingName].filter(Boolean).join("  ·  "), TEXT_WIDTH),
      56,
      368,
    );

    ctx.fillStyle = primary;
    ctx.fillRect(56, 420, 888, 2);
    ctx.fillStyle = muted;
    ctx.font = `22px ${bodyFont}`;
    ctx.fillText("MEMBER ID", 56, 470);
    ctx.fillStyle = foreground;
    ctx.font = `bold 40px ${bodyFont}`;
    ctx.fillText(member.memberCardNo ?? "PENDING", 56, 520);
    ctx.fillStyle = muted;
    ctx.font = `22px ${bodyFont}`;
    ctx.fillText("Software Engineering Club · Daffodil International University", 56, 566);

    ctx.save();
    ctx.translate(WIDTH / 2, HEIGHT / 2);
    ctx.rotate(-Math.PI / 7);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = primary;
    ctx.font = `bold 110px ${headingFont}`;
    ctx.textAlign = "center";
    ctx.fillText(watermark, 0, 0);
    ctx.restore();
  }, [member, watermark]);

  useEffect(() => {
    draw();
    void document.fonts.ready.then(draw);
  }, [draw]);

  function downloadPng() {
    draw();
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `diu-sec-id-${member.studentId}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }, "image/png");
  }

  return (
    <div className="space-y-4">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${member.name}, ${member.studentId}, ${member.email}. Member ID ${member.memberCardNo ?? "pending"}. ${watermark}.`}
        className="h-auto w-full max-w-[600px] rounded-xl border border-border shadow-sm"
      />
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {member.status === "PENDING"
          ? "Pending approval — your card becomes active once an admin approves it."
          : member.status === "APPROVED"
            ? "Active member card."
            : "This card is no longer valid."}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={downloadPng}
          className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Download PNG
        </button>
        <a
          href={pdfUrl}
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Download PDF
        </a>
      </div>
    </div>
  );
}
