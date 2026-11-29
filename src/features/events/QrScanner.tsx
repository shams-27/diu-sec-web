import { useEffect, useRef, useState } from "react";

export function scannerErrorMessageFor(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  return `Camera access failed. Type the QR token manually instead.${detail ? ` (${detail})` : ""}`;
}

type ScannerInstance = {
  start: (
    constraints: { facingMode: string },
    options: { fps: number; qrbox: number },
    onSuccess: (token: string) => void,
    onFailure: () => void,
  ) => Promise<unknown>;
  stop: () => Promise<unknown>;
  clear: () => void;
};

/** Camera code loads on demand; the manual token field stays in the parent form. */
export function QrScanner({ onScan, onError }: { onScan: (token: string) => void; onError?: (message: string) => void }) {
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<ScannerInstance | null>(null);
  const scanRef = useRef(onScan);
  const errorRef = useRef(onError);
  scanRef.current = onScan;
  errorRef.current = onError;

  useEffect(() => {
    return () => {
      void scannerRef.current?.stop();
      scannerRef.current?.clear();
      scannerRef.current = null;
    };
  }, []);

  async function startScanner() {
    try {
      setCameraError(null);
      const { Html5Qrcode } = await import("html5-qrcode");
      const instance = new Html5Qrcode("qr-reader") as unknown as ScannerInstance;
      scannerRef.current = instance;
      await instance.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 200 },
        (token) => {
          scanRef.current(token);
          void stopScanner();
        },
        () => {},
      );
      setScanning(true);
    } catch (error) {
      scannerRef.current?.clear();
      scannerRef.current = null;
      const message = scannerErrorMessageFor(error);
      setCameraError(message);
      errorRef.current?.(message);
      setScanning(false);
    }
  }

  async function stopScanner() {
    try {
      await scannerRef.current?.stop();
    } finally {
      scannerRef.current?.clear();
      scannerRef.current = null;
      setScanning(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-2xl tracking-wide">Scan a QR code</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Point the camera at a registration QR. The token is copied into the form; press Check in to confirm.
      </p>
      <div id="qr-reader" className="mt-4 min-h-48 overflow-hidden rounded-xl border border-border bg-muted" />
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void startScanner()}
          disabled={scanning}
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {scanning ? "Scanner running…" : "Start camera"}
        </button>
        {scanning ? (
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Stop camera
          </button>
        ) : null}
      </div>
      {cameraError ? (
        <p role="alert" className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {cameraError}
        </p>
      ) : null}
    </section>
  );
}
