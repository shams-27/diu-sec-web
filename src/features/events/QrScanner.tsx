import { useEffect, useId, useRef } from "react";

export function scannerErrorMessageFor(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  return `Camera unavailable — enter the token manually.${detail ? ` (${detail})` : ""}`;
}

/** Camera code is loaded only after mount; callers keep a manual token field for failures. */
export function QrScanner({
  onScan,
  onError,
}: {
  onScan: (token: string) => void;
  onError?: (message: string) => void;
}) {
  const elementId = `qr-scanner-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const scanRef = useRef(onScan);
  const errorRef = useRef(onError);
  scanRef.current = onScan;
  errorRef.current = onError;

  useEffect(() => {
    let active = true;
    let scanner: import("html5-qrcode").Html5Qrcode | null = null;
    const fail = (error: unknown) => errorRef.current?.(scannerErrorMessageFor(error));

    void import("html5-qrcode")
      .then(({ Html5Qrcode, Html5QrcodeSupportedFormats }) => {
        if (!active) return;
        const instance = new Html5Qrcode(elementId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
        });
        scanner = instance;
        void instance
          .start({ facingMode: "environment" }, { fps: 10, qrbox: 250 }, (token) => scanRef.current(token), () => {})
          .catch(fail);
      })
      .catch(fail);

    return () => {
      active = false;
      if (scanner) void scanner.stop().then(() => scanner?.clear()).catch(() => {});
    };
  }, [elementId]);

  return (
    <div className="space-y-2">
      <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Camera scanner</p>
      <div id={elementId} className="min-h-48 border-2 border-foreground bg-card" aria-label="QR code scanner" />
    </div>
  );
}
