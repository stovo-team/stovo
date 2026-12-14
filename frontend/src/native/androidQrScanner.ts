import { Capacitor } from "@capacitor/core";
import { BarcodeFormat, BarcodeScanner } from "@capacitor-mlkit/barcode-scanning";

export const ANDROID_QR_SCANNER_INSTALLING_MESSAGE = "QR scanner is being installed. Try again shortly or use your password.";
export function isAndroidQrCameraUnavailable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /camera.*(?:permission|denied|unavailable|access)|(?:permission|denied|access).*camera/i.test(message);
}

export async function scanAndroidLoginQR(): Promise<string | null> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return null;

  let { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (!available) {
    await BarcodeScanner.installGoogleBarcodeScannerModule();
    ({ available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable());
  }
  if (!available) throw new Error(ANDROID_QR_SCANNER_INSTALLING_MESSAGE);

  const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode], autoZoom: true });
  return barcodes.find((barcode) => barcode.rawValue)?.rawValue ?? null;
}
