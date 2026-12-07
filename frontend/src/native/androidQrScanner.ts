import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { BarcodeFormat, BarcodeScanner } from "@capacitor-mlkit/barcode-scanning";

export const ANDROID_QR_SCANNER_INSTALLING_MESSAGE = "QR scanner is being installed. Try again shortly or use your password.";
const SCANNER_ACTIVE_CLASS = "android-qr-scanner-active";

export type AndroidQrScanOptions = {
  signal?: AbortSignal;
  onScannerVisibilityChange?: (visible: boolean) => void;
};

export function isAndroidQrCameraUnavailable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /camera.*(?:permission|denied|unavailable|access)|(?:permission|denied|access).*camera/i.test(message);
}

async function ensureCameraPermission(): Promise<void> {
  let { camera } = await BarcodeScanner.checkPermissions();
  if (camera !== "granted") {
    const result = await BarcodeScanner.requestPermissions();
    camera = result.camera;
  }
  if (camera !== "granted") {
    throw new Error("Camera permission denied");
  }
}

function setScannerActiveClass(active: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle(SCANNER_ACTIVE_CLASS, active);
  document.body?.classList.toggle(SCANNER_ACTIVE_CLASS, active);
  if (active) {
    document.documentElement.style.setProperty("background", "transparent", "important");
    document.body?.style.setProperty("background", "transparent", "important");
  } else {
    document.documentElement.style.removeProperty("background");
    document.body?.style.removeProperty("background");
  }
}

export async function scanAndroidLoginQR(options?: AndroidQrScanOptions): Promise<string | null> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return null;
  if (options?.signal?.aborted) return null;

  await ensureCameraPermission();
  if (options?.signal?.aborted) return null;

  let settled = false;
  let scanStarted = false;
  const listeners: PluginListenerHandle[] = [];
  let onAbort: (() => void) | null = null;

  setScannerActiveClass(true);
  options?.onScannerVisibilityChange?.(true);

  try {
    return await new Promise<string | null>((resolve, reject) => {
      const finishResolve = (value: string | null) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const finishReject = (error: unknown) => {
        if (settled) return;
        settled = true;
        reject(error);
      };

      onAbort = () => finishResolve(null);
      if (options?.signal) {
        if (options.signal.aborted) {
          finishResolve(null);
          return;
        }
        options.signal.addEventListener("abort", onAbort, { once: true });
      }

      void (async () => {
        try {
          listeners.push(await BarcodeScanner.addListener("barcodesScanned", (event) => {
            const rawValue = event.barcodes.find((barcode) => barcode.rawValue)?.rawValue ?? null;
            if (rawValue) finishResolve(rawValue);
          }));
          listeners.push(await BarcodeScanner.addListener("scanError", (event) => {
            finishReject(new Error(event.message || "QR scan failed"));
          }));
          if (settled) return;
          scanStarted = true;
          await BarcodeScanner.startScan({ formats: [BarcodeFormat.QrCode] });
        } catch (error) {
          if (error instanceof Error && error.message === "scan canceled.") {
            finishResolve(null);
            return;
          }
          finishReject(error);
        }
      })();
    });
  } finally {
    if (onAbort && options?.signal) {
      options.signal.removeEventListener("abort", onAbort);
    }
    await Promise.all(listeners.map((listener) => listener.remove().catch(() => undefined)));
    if (scanStarted) {
      await BarcodeScanner.stopScan().catch(() => undefined);
    }
    setScannerActiveClass(false);
    options?.onScannerVisibilityChange?.(false);
  }
}
