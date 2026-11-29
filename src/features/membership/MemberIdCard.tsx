import { useEffect, useRef } from "react";
import type { dto } from "../../shared/contracts";

/** Public member projection plus the local data needed to render/download a card. */
export type MemberCardData = dto.MemberPublicDto & {
  memberId: string;
  cardToken: string;
  batch: string;
  wingName: string;
};

export function MemberIdCard({ member }: { member: MemberCardData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfUrl = `/api/members/${member.memberId}/card.pdf?token=${encodeURIComponent(member.cardToken)}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const styles = getComputedStyle(canvas);
    const color = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
    const navy = color("--primary", "navy");
    const blue = color("--secondary", "royalblue");
    const paper = color("--card", "white");
    const ink = color("--foreground", "black");

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 1000, 600);
    ctx.fillStyle = ink;
    ctx.fillRect(32, 32, 940, 540);
    ctx.fillStyle = navy;
    ctx.fillRect(16, 16, 940, 540);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 16, 940, 540);
    ctx.fillStyle = blue;
    ctx.fillRect(16, 16, 940, 96);

    ctx.fillStyle = paper;
    ctx.textBaseline = "middle";
    ctx.font = "bold 62px sans-serif";
    ctx.fillText("DIU SEC", 56, 66);
    ctx.font = "bold 26px monospace";
    ctx.textAlign = "right";
    ctx.fillText("DIGITAL MEMBER ID CARD", 928, 70);
    ctx.textAlign = "left";

    ctx.font = "bold 66px sans-serif";
    ctx.fillText(member.name, 56, 216, 760);
    ctx.font = "bold 32px monospace";
    ctx.fillText(`STUDENT ID  ${member.studentId}`, 56, 306, 860);
    ctx.fillText(`BATCH  ${member.batch || "—"}`, 56, 358, 860);
    ctx.fillText(`WING  ${member.wingName}`, 56, 410, 860);
    ctx.fillText(`MEMBER NO  ${member.memberCardNo ?? "PENDING"}`, 56, 462, 860);

    ctx.save();
    ctx.translate(500, 330);
    ctx.rotate(-Math.PI / 12);
    ctx.textAlign = "center";
    ctx.font = "bold 88px monospace";
    ctx.globalAlpha = 0.22;
    ctx.fillText("PENDING APPROVAL", 0, 0, 900);
    ctx.restore();
  }, [member]);

  function downloadPng() {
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
    <section aria-labelledby="member-card-title" className="mt-8 border-2 border-foreground bg-card p-4 sm:p-6">
      <h2 id="member-card-title" className="font-heading text-3xl tracking-wide sm:text-4xl">
        Your digital ID card
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">Save a copy now; the card activates once your application is approved.</p>
      <figure className="mt-4">
        <canvas
          ref={canvasRef}
          width={1000} height={600}
          role="img"
          aria-label="Digital member ID card"
          className="h-auto w-full border-2 border-foreground"
        />
        <figcaption className="sr-only">
          Digital member ID card. Name: {member.name}. Student ID: {member.studentId}. Batch: {member.batch || "not provided"}.
          Wing: {member.wingName}. Member number: {member.memberCardNo ?? "pending"}. Status: PENDING APPROVAL.
        </figcaption>
      </figure>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={downloadPng}
          className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-bold uppercase tracking-wide text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Download PNG
        </button>
        <a
          href={pdfUrl}
          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-bold uppercase tracking-wide text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Download PDF
        </a>
      </div>
    </section>
  );
}
